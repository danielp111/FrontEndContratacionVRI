import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { AuthService } from '@core/autenticacion/auth.service';

import { rutaDeRegreso, sesionGuard, sinSesionGuard } from './sesion.guard';

@Component({ template: 'pagina' })
class PaginaComponent {}

describe('sesionGuard y sinSesionGuard', () => {
  let haySesion: boolean;

  beforeEach(() => {
    haySesion = false;
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { haySesion: () => haySesion } },
        provideRouter([
          { path: 'login', component: PaginaComponent, canActivate: [sinSesionGuard] },
          {
            path: '',
            canActivateChild: [sesionGuard],
            children: [
              { path: 'inicio', component: PaginaComponent },
              { path: 'catalogos/rubros', component: PaginaComponent },
            ],
          },
        ]),
      ],
    });
  });

  it('sin sesión lleva a /login recordando a dónde iba', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/catalogos/rubros?texto=1052');
    expect(TestBed.inject(Router).url).toBe('/login?volver=%2Fcatalogos%2Frubros%3Ftexto%3D1052');
  });

  it('con sesión deja pasar y /login lleva a /inicio', async () => {
    haySesion = true;
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/catalogos/rubros');
    expect(TestBed.inject(Router).url).toBe('/catalogos/rubros');
    await harness.navigateByUrl('/login');
    expect(TestBed.inject(Router).url).toBe('/inicio');
  });

  it('solo acepta rutas internas como regreso', () => {
    expect(rutaDeRegreso('/catalogos/rubros')).toBe('/catalogos/rubros');
    expect(rutaDeRegreso(null)).toBe('/inicio');
    expect(rutaDeRegreso('https://sitio-ajeno.com')).toBe('/inicio');
    expect(rutaDeRegreso('//sitio-ajeno.com')).toBe('/inicio');
    expect(rutaDeRegreso('/login')).toBe('/inicio');
  });
});
