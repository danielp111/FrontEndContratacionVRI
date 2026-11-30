import { TestBed } from '@angular/core/testing';

import { UsuarioActualService } from './usuario-actual.service';

describe('UsuarioActualService', () => {
  let servicio: UsuarioActualService;

  beforeEach(() => {
    servicio = TestBed.inject(UsuarioActualService);
  });

  it('empieza sin usuario: lo llena AuthService al iniciar sesión', () => {
    expect(servicio.usuario()).toBeNull();
    expect(servicio.etiquetaRol()).toBe('');
  });

  it('arma las iniciales con el primer nombre y el último apellido', () => {
    servicio.establecer({ nombre: 'María José Pérez Gómez', correo: 'm@unicauca.edu.co', rol: 'ABOGADO', fotoUrl: null });
    expect(servicio.iniciales()).toBe('MG');
    expect(servicio.etiquetaRol()).toBe('Abogado');
  });

  it('queda sin usuario al limpiar', () => {
    servicio.establecer({ nombre: 'Ana', correo: 'a@unicauca.edu.co', rol: 'VICERRECTOR', fotoUrl: null });
    servicio.limpiar();
    expect(servicio.usuario()).toBeNull();
    expect(servicio.iniciales()).toBe('');
  });
});
