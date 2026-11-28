import { TestBed } from '@angular/core/testing';

import { DURACION_NOTIFICACION_MS, NotificacionService } from './notificacion.service';

describe('NotificacionService', () => {
  let servicio: NotificacionService;

  beforeEach(() => {
    vi.useFakeTimers();
    servicio = TestBed.inject(NotificacionService);
  });

  afterEach(() => vi.useRealTimers());

  it('muestra una sola a la vez: la nueva reemplaza a la anterior', () => {
    servicio.exito('Primera');
    servicio.error('Segunda', 'Detalle');
    expect(servicio.actual()).toMatchObject({ tipo: 'error', titulo: 'Segunda', texto: 'Detalle' });
  });

  it('se cierra sola a los 5 segundos, salvo mientras está en pausa', () => {
    servicio.info('Aviso');
    servicio.pausar();
    vi.advanceTimersByTime(DURACION_NOTIFICACION_MS * 2);
    expect(servicio.actual()).not.toBeNull();

    servicio.reanudar();
    vi.advanceTimersByTime(DURACION_NOTIFICACION_MS);
    expect(servicio.actual()).toBeNull();
  });
});
