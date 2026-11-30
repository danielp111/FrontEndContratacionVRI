import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FOTOS_LOGIN, INTERVALO_CARRUSEL_MS, LoginCarruselComponent } from './login-carrusel.component';

describe('LoginCarruselComponent', () => {
  let fixture: ComponentFixture<LoginCarruselComponent>;
  let elemento: HTMLElement;

  /** Índice de la foto visible. */
  const actual = () =>
    [...elemento.querySelectorAll('.carrusel__foto')].findIndex((f) => f.classList.contains('carrusel__foto--actual'));

  async function avanzar(ms: number): Promise<void> {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    vi.useFakeTimers();
    fixture = TestBed.createComponent(LoginCarruselComponent);
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => vi.useRealTimers());

  it('muestra las tres fotos decorativas, sin flechas ni indicadores', () => {
    const fotos = elemento.querySelectorAll<HTMLImageElement>('.carrusel__foto');
    expect(fotos.length).toBe(FOTOS_LOGIN.length);
    fotos.forEach((f) => expect(f.getAttribute('alt')).toBe(''));
    expect(actual()).toBe(0);
    expect(elemento.querySelectorAll('button').length).toBe(1);
  });

  it('cambia sola cada 2 segundos y vuelve a la primera', async () => {
    expect(INTERVALO_CARRUSEL_MS).toBe(2000);
    await avanzar(1999);
    expect(actual()).toBe(0);
    await avanzar(1);
    expect(actual()).toBe(1);
    await avanzar(2000);
    expect(actual()).toBe(2);
    await avanzar(2000);
    expect(actual()).toBe(0);
  });

  it('se pausa con el botón y mientras el puntero está encima', async () => {
    const boton = elemento.querySelector<HTMLButtonElement>('.carrusel__pausa')!;
    expect(boton.getAttribute('aria-label')).toContain('Pausar');

    boton.click();
    await avanzar(6000);
    expect(actual()).toBe(0);
    expect(boton.getAttribute('aria-pressed')).toBe('true');
    expect(boton.getAttribute('aria-label')).toContain('Reanudar');

    boton.click();
    await avanzar(2000);
    expect(actual()).toBe(1);

    elemento.querySelector('.carrusel')!.dispatchEvent(new MouseEvent('mouseenter'));
    await avanzar(6000);
    expect(actual()).toBe(1);
    elemento.querySelector('.carrusel')!.dispatchEvent(new MouseEvent('mouseleave'));
    await avanzar(2000);
    expect(actual()).toBe(2);
  });
});
