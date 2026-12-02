import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

import { rolGuard } from './rol.guard';

@Component({ template: 'pantalla' })
class PantallaComponent {}

describe('rolGuard', () => {
  async function navegar(rol: Rol): Promise<string> {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideRouter([
          { path: 'inicio', component: PantallaComponent },
          { path: 'usuarios', component: PantallaComponent, canActivate: [rolGuard('ADMIN')] },
        ]),
      ],
    });
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'P', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/usuarios');
    return TestBed.inject(Router).url;
  }

  it('deja pasar al rol permitido', async () => {
    expect(await navegar('ADMIN')).toBe('/usuarios');
  });

  it('lleva al inicio y avisa si el rol no puede abrir la pantalla', async () => {
    expect(await navegar('ABOGADO')).toBe('/inicio');
    const aviso = TestBed.inject(NotificacionService).actual();
    expect(aviso?.tipo).toBe('seguridad');
    expect(aviso?.titulo).toBe('No tiene permiso para abrir esa pantalla');
  });
});
