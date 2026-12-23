type Child = Node | string | null | undefined | false;
type Props = Record<string, unknown>;

/** Creates an element. `on*` props become listeners, the rest attributes. Text is never parsed as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    else if (key === 'value') (el as unknown as HTMLInputElement).value = String(value);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  return el;
}

export interface Choice<T> {
  value: T;
  label: string;
}

/** A row of buttons of which exactly one is on. */
export function segmented<T>(label: string, choices: Choice<T>[], value: T, onChange: (v: T) => void): HTMLElement {
  const buttons = choices.map((c) =>
    h('button', {
      type: 'button',
      class: 'seg',
      'aria-pressed': String(c.value === value),
      onclick: () => {
        buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(choices[i]!.value === c.value)));
        onChange(c.value);
      },
    }, c.label),
  );
  return h('div', { class: 'segmented', role: 'group', 'aria-label': label }, ...buttons);
}

export function field(label: string, control: HTMLElement): HTMLElement {
  return h('div', { class: 'field' }, h('span', { class: 'field-label' }, label), control);
}
