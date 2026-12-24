import '@fontsource/limelight/latin-400.css';
import '@fontsource-variable/jost';
import './ui/style.css';
import { Sound } from './audio/sound';
import { Director } from './director';
import { DEFAULT_RULES, type Rules } from './engine/rules';
import type { GameHost } from './host/host';
import { clearSavedGame, loadSavedGame, LocalHost } from './host/localHost';
import { loadTicket, Session, type Ending, type NetHost } from './net/session';
import { createCardArt } from './render/cards3d';
import { DECKS } from './render/decks';
import { Room } from './render/room';
import { guessQuality, Stage } from './render/stage';
import { TableView } from './render/tableView';
import { loadSettings, saveSettings, SPEEDS } from './settings';
import { h } from './ui/dom';
import { Hud } from './ui/hud';
import { Sheets } from './ui/sheets';

const $ = (id: string) => document.getElementById(id)!;

async function boot(): Promise<void> {
  // ?webgl forces the fallback renderer, ?seed=1 fixes the deal, ?debug exposes the game to the browser check.
  const query = new URLSearchParams(location.search);
  const settings = loadSettings();
  const auto = settings.quality === 'auto';
  const quality = settings.quality === 'auto' ? guessQuality() : settings.quality;

  const stage = await Stage.create($('canvas') as HTMLCanvasElement, quality, auto, query.has('webgl'));
  const sound = new Sound();
  const room = new Room(stage.scene, quality === 'high' ? 130 : 60);
  stage.addShadowLight(room.key);
  const art = await createCardArt(quality === 'low' ? 0.7 : 1, Math.min(8, stage.renderer.getMaxAnisotropy()), DECKS[settings.deck] ?? DECKS.deco);
  const table = new TableView(stage, room, art, sound);

  const ui = $('ui');
  const sheets = new Sheets(ui, (on) => (stage.clock.paused = on));
  let director: Director | null = null;
  let host: GameHost | null = null;
  let session: Session | null = null;
  const offline = h('div', { class: 'offline-note', role: 'status', hidden: true });
  let players = settings.players as number;

  /** The rules for the next game started here. */
  const rulesNow = (): Rules => ({ ...DEFAULT_RULES, ...settings.scoring, roundPattern: settings.roundPattern, jokerTurnUp: settings.turnedJoker });

  const hud = new Hud(ui, {
    scores: () => {
      const view = director?.view;
      if (view && !sheets.open) void sheets.scores(host!.seats, view.results, view.scores);
    },
    menu: () => {
      if (sheets.open) return;
      sheets.menu(session !== null, {
        rules: () => void sheets.rules(director?.view?.rules ?? rulesNow()),
        settings: () => void openSettings(),
        quit: () => {
          leave();
          title();
        },
      });
    },
  });
  ui.append(offline);

  const safe = () => {
    const css = getComputedStyle($('safe'));
    return { top: parseFloat(css.paddingTop) || 0, bottom: parseFloat(css.paddingBottom) || 0 };
  };
  const relayout = () => {
    const { top, bottom } = safe();
    const portrait = stage.width < stage.height * 0.8;
    table.relayout({ top: top + 48, bottom: bottom + (portrait ? 58 : 0) }, players);
    director?.reposition();
  };
  stage.onResize = relayout;

  const applySettings = () => {
    sound.enabled = settings.sound;
    stage.clock.speed = Number(query.get('speed')) || SPEEDS[settings.speed];
    void art.setDeck(DECKS[settings.deck] ?? DECKS.deco);
    room.setFelt(settings.felt);
    const wanted = settings.quality === 'auto' ? guessQuality() : settings.quality;
    if (settings.quality !== 'auto' && wanted !== stage.quality) stage.setQuality(wanted);
    saveSettings(settings);
  };
  const openSettings = () =>
    sheets.settings(settings, `Rendering with ${stage.backend}. Some graphics changes need a reload.`, applySettings);

  /** Clears the table, but stays in an online room. */
  const clear = () => {
    director?.stop();
    director = null;
    host = null;
    sheets.close();
  };

  const leave = () => {
    session?.leave();
    session = null;
    offline.hidden = true;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    clear();
  };

  const begin = (next: LocalHost | NetHost) => {
    clear();
    host = next;
    players = next.seats.length;
    director = new Director(next, stage, table, hud, sheets, sound, (choice) => {
      if (choice === 'again' && session) {
        session.ready();
        director?.waitForOthers();
      } else if (choice === 'again') begin(newGame());
      else {
        leave();
        title();
      }
    });
    relayout();
    next.start();
  };

  const newGame = () => {
    const several = settings.humans.slice(0, settings.players).filter(Boolean).length > 1;
    const nameOf = (i: number) => {
      const name = settings.names[i]!.trim();
      return !name || (several && name === 'You') ? `Player ${i + 1}` : name; // "Pass to You" would help nobody
    };
    return LocalHost.create(
      Array.from({ length: settings.players }, (_, i) => ({
        name: nameOf(i),
        kind: settings.humans[i] ? 'human' : 'ai',
        difficulty: settings.difficulty,
      })),
      rulesNow(),
      query.has('seed') ? Number(query.get('seed')) : undefined,
    );
  };

  // ---------------------------------------------------------- online

  const ENDINGS: Record<Ending, [title: string, text: string]> = {
    unreachable: ['No game server', 'The game server does not answer. Check your connection and try again.'],
    gone: ['This table is gone', 'The game behind this link has ended or was never there. Ask for a new link.'],
    full: ['The table is full', 'All seats are taken by now.'],
    busy: ['Too busy', 'The server has no room for another table right now. Try again later.'],
    removed: ['You lost your seat', 'Your seat was given up before the cards were dealt. You can use the link again to sit down.'],
    replaced: ['Playing elsewhere', 'You opened this game in another tab or on another device, so it stopped here.'],
    bad: ['Something went wrong', 'The server did not understand this page. Reload it and try again.'],
  };

  const goOnline = (intent: ConstructorParameters<typeof Session>[0]) => {
    leave();
    table.reset(settings.players, 0);
    offline.textContent = 'Connecting';
    offline.hidden = false;
    let refresh: ((room: Session['room'] & {}, seat: number | null) => void) | null = null;
    let shown = '';
    const mine: Session = new Session(intent, {
      room: (room, seat) => {
        // With the code in the address bar, a reload leads back to this table.
        if (seat !== null) history.replaceState(null, '', `${location.pathname}${location.search}#join=${mine.code}`);
        const want = seat === null ? 'invited' : room.playing ? 'table' : 'lobby';
        if (want !== shown) {
          shown = want;
          refresh = null;
          if (want === 'invited') refresh = sheets.invited(settings, { change: () => saveSettings(settings), join: () => mine.join(settings.onlineName), back: () => { leave(); title(); } });
          if (want === 'lobby') {
            const update = sheets.lobby(mine.invitation, { start: () => mine.start(), remove: (s) => mine.remove(s), leave: () => { leave(); title(); } });
            refresh = (r, me) => update(r, me!);
          }
        }
        refresh?.(room, seat);
      },
      table: begin,
      offline: (on) => {
        offline.textContent = 'Connection lost, trying again';
        offline.hidden = !on;
      },
      ended: (why) => {
        leave();
        table.reset(settings.players, 0);
        void sheets.notice(...ENDINGS[why], 'Title screen').then(title);
      },
    });
    session = mine;
  };

  /** Follows an invitation in the address bar, if there is one. */
  const followLink = (): boolean => {
    const code = /^#join=([\w-]{8,64})$/.exec(location.hash)?.[1];
    if (!code || code === session?.code) return session !== null;
    const ticket = loadTicket();
    goOnline(ticket?.code === code ? { t: 'join', ...ticket } : { t: 'peek', code });
    return true;
  };
  addEventListener('hashchange', followLink);

  const openTable = () =>
    sheets.openTable(settings, {
      change: () => {
        saveSettings(settings);
        if (settings.players !== players) {
          players = settings.players;
          table.reset(players, 0);
          relayout();
        }
      },
      open: () => goOnline({
        t: 'create',
        name: settings.onlineName,
        options: { players: settings.players, difficulty: settings.difficulty, roundPattern: settings.roundPattern, jokerTurnUp: settings.turnedJoker, scoring: settings.scoring },
      }),
      back: title,
    });

  const title = () => {
    const saved = loadSavedGame();
    const ticket = loadTicket();
    table.reset(settings.players, 0);
    relayout();
    sheets.title(settings, {
      change: () => saveSettings(settings),
      start: () => {
        clearSavedGame();
        begin(newGame());
      },
      resume: saved && (() => begin(LocalHost.resume(saved))),
      online: openTable,
      rejoin: ticket && (() => goOnline({ t: 'join', ...ticket })),
      rules: () => void sheets.rules(rulesNow()).then(title),
      settings: () => void openSettings().then(title),
    });
  };

  // Buttons and cards alike: the first touch anywhere is what lets sound start.
  addEventListener('pointerdown', () => sound.unlock(), { capture: true });
  addEventListener('contextmenu', (e) => e.target === stage.canvas && e.preventDefault());

  applySettings();
  relayout();
  if (!followLink()) title();
  table.warmUp();
  stage.start();
  await stage.rendered(4);
  document.body.classList.add('ready');
  if (query.has('debug')) Object.assign(window, { ohHell: { stage, table, view: () => director?.view } });
}

boot().catch((error: unknown) => {
  console.error(error);
  document.body.classList.add('failed');
});
