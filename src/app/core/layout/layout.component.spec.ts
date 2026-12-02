import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';

import { LayoutComponent } from './layout.component';

@Component({ template: '<h1 class="vri-titulo-pagina"><span>Contratos</span></h1>' })
class PaginaPruebaComponent {}

describe('LayoutComponent', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: '',
            component: LayoutComponent,
            children: [
              { path: 'inicio', component: PaginaPruebaComponent },
              { path: 'contratos', component: PaginaPruebaComponent },
              { path: 'catalogos/dependencias', component: PaginaPruebaComponent },
            ],
          },
        ]),
      ],
    });
    TestBed.inject(UsuarioActualService).establecer({ id: 1, nombre: 'Admin', correo: 'a@unicauca.edu.co', rol: 'ADMIN', fotoUrl: null });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/contratos');
  });

  it('arma la estructura .vri-app con sidebar, header, main y footer', () => {
    const app = harness.routeNativeElement!.ownerDocument.querySelector('.vri-app')!;
    expect(app.querySelector(':scope > nav.vri-sidebar')).not.toBeNull();
    expect(app.querySelector('.vri-principal > header.vri-header')).not.toBeNull();
    expect(app.querySelector('.vri-principal > main.vri-contenido h1')?.textContent).toContain('Contratos');
    expect(app.querySelector('.vri-principal > footer.vri-footer')).not.toBeNull();
  });

  it('marca la opción activa del menú con .activo y aria-current', () => {
    const activos = document.querySelectorAll('.vri-app nav.vri-sidebar a.activo');
    expect(activos.length).toBe(1);
    expect(activos[0].textContent).toContain('Contratos');
    expect(activos[0].getAttribute('aria-current')).toBe('page');
  });

  it('pone aria-hidden en los íconos del menú', () => {
    const iconos = document.querySelectorAll('.vri-sidebar .material-symbols-outlined');
    expect(iconos.length).toBeGreaterThan(0);
    iconos.forEach((icono) => expect(icono.getAttribute('aria-hidden')).toBe('true'));
  });

  it('tiene un botón con aria-label para abrir el menú en pantallas pequeñas', () => {
    const boton = document.querySelector('header.vri-header button[aria-controls]');
    expect(boton?.getAttribute('aria-label')).toBe('Abrir menú principal');
    expect(document.getElementById(boton!.getAttribute('aria-controls')!)).not.toBeNull();
  });

  it('despliega el grupo Catálogos al entrar a una de sus páginas y deja plegarlo', async () => {
    await harness.navigateByUrl('/catalogos/dependencias');
    const grupo = document.querySelector<HTMLButtonElement>('.vri-app > nav button[aria-controls]')!;
    const submenu = document.getElementById(grupo.getAttribute('aria-controls')!)!;

    expect(grupo.textContent).toContain('Catálogos');
    expect(grupo.getAttribute('aria-expanded')).toBe('true');
    expect(submenu.hidden).toBe(false);
    expect(submenu.querySelector('a[aria-current="page"]')!.textContent).toContain('Dependencias');

    grupo.click();
    await harness.fixture.whenStable();
    expect(grupo.getAttribute('aria-expanded')).toBe('false');
    expect(submenu.hidden).toBe(true);
    // Plegado, el grupo se resalta para indicar que la página actual está dentro.
    expect(grupo.classList).toContain('activo');
  });
});
