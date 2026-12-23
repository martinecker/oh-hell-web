import '@fontsource/limelight/latin-400.css';
import '@fontsource-variable/jost';
import './ui/style.css';
import { Sound } from './audio/sound';
import { Director } from './director';
import { DEFAULT_RULES } from './engine/rules';
import type { SeatConfig } from './host/host';
import { clearSavedGame, loadSavedGame, LocalHost } from './host/localHost';
import { createCardArt } from './render/cards3d';
import { DECKS } from './render/decks';
import { Room } from './render/room';
import { guessQuality, Stage } from './render/stage';
import { TableView } from './render/tableView';
import { loadSettings, saveSettings, SPEEDS } from './settings';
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
  let players = settings.players as number;

  const hud = new Hud(ui, {
    scores: () => {
      const view = director?.view;
      if (view && !sheets.open) void sheets.scores(seats, view.results, view.scores);
    },
    menu: () => {
      if (sheets.open) return;
      sheets.menu({
        rules: () => void sheets.rules(),
        settings: () => void openSettings(),
        quit: () => {
          leave();
          title();
        },
      });
    },
  });
  let seats: readonly SeatConfig[] = [];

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

  const leave = () => {
    director?.stop();
    director = null;
    sheets.close();
  };

  const begin = (host: LocalHost) => {
    leave();
    seats = host.seats;
    players = seats.length;
    director = new Director(host, stage, table, hud, sheets, sound, (choice) => {
      if (choice === 'again') begin(newGame());
      else {
        leave();
        title();
      }
    });
    relayout();
    host.start();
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
      { ...DEFAULT_RULES, roundPattern: settings.roundPattern, jokerTurnUp: settings.turnedJoker },
      query.has('seed') ? Number(query.get('seed')) : undefined,
    );
  };

  const title = () => {
    const saved = loadSavedGame();
    table.reset(settings.players, 0);
    relayout();
    sheets.title(settings, {
      change: () => saveSettings(settings),
      start: () => {
        clearSavedGame();
        begin(newGame());
      },
      resume: saved && (() => begin(LocalHost.resume(saved))),
      rules: () => void sheets.rules().then(title),
      settings: () => void openSettings().then(title),
    });
  };

  // Buttons and cards alike: the first touch anywhere is what lets sound start.
  addEventListener('pointerdown', () => sound.unlock(), { capture: true });
  addEventListener('contextmenu', (e) => e.target === stage.canvas && e.preventDefault());

  applySettings();
  relayout();
  title();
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
