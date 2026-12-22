import { getPreference, parsePreference, resolveIsDark, setPreference, THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from './theme';

function mockSystem(dark: boolean) {
  window.matchMedia = jest.fn().mockReturnValue({ matches: dark }) as unknown as typeof window.matchMedia;
}
const isDark = () => document.documentElement.classList.contains('dark');

describe('tema', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    mockSystem(false);
  });

  it('un valor desconocido equivale a sistema', () => {
    expect(parsePreference(null)).toBe('system');
    expect(parsePreference('azul')).toBe('system');
  });

  it('guarda la elección y aplica la clase', () => {
    setPreference('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(isDark()).toBe(true);
    setPreference('light');
    expect(isDark()).toBe(false);
  });

  it('con sistema sigue la preferencia del equipo', () => {
    mockSystem(true);
    setPreference('system');
    expect(isDark()).toBe(true);
  });

  it('funciona con el almacenamiento bloqueado', () => {
    const get = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    const set = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    setPreference('dark');
    expect(getPreference()).toBe('dark');
    expect(isDark()).toBe(true);
    get.mockRestore();
    set.mockRestore();
  });

  it.each([
    ['dark', false], ['light', true], ['system', true], ['system', false], [null, true], [null, false],
  ])('el script del head resuelve igual que resolveIsDark (%p, sistema oscuro: %p)', (stored, system) => {
    setPreference('system');
    localStorage.clear();
    if (stored) localStorage.setItem(THEME_STORAGE_KEY, stored as string);
    mockSystem(system as boolean);
    new Function('matchMedia', THEME_INIT_SCRIPT)(window.matchMedia);
    expect(isDark()).toBe(resolveIsDark());
  });
});
