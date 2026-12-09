import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { suspension } from '../../datos-prueba';
import { Suspension } from '../../modelos/suspension';
import { SeccionSuspensionesComponent } from './seccion-suspensiones.component';

describe('SeccionSuspensionesComponent', () => {
  const url = `${environment.apiUrl}/contratos/7/suspensiones`;
  let fixture: ComponentFixture<SeccionSuspensionesComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;
  let cambios: number;

  const estable = () => fixture.whenStable();
  const campo = <T extends HTMLElement = HTMLInputElement>(id: string) => elemento.querySelector<T>(`#${id}`)!;
  const error = (id: string) => elemento.querySelector(`#${id}-error`)?.textContent!.trim() ?? '';
  const boton = (texto: string) =>
    [...elemento.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes(texto));
  const clic = async (b: HTMLElement | undefined) => {
    b!.click();
    await estable();
  };
  const escribir = async (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    await estable();
  };
  const lista = () => fixture.componentInstance.suspensiones();

  async function iniciar(suspensiones: Suspension[], editable = true): Promise<void> {
    fixture = TestBed.createComponent(SeccionSuspensionesComponent);
    elemento = fixture.nativeElement;
    fixture.componentRef.setInput('contratoId', 7);
    fixture.componentRef.setInput('fechaInicioContrato', '2026-03-01');
    fixture.componentRef.setInput('editable', editable);
    fixture.componentRef.setInput('motivoSoloLectura', editable ? null : 'Solo consulta.');
    fixture.componentRef.setInput('suspensiones', suspensiones);
    cambios = 0;
    fixture.componentInstance.cambio.subscribe(() => cambios++);
    await estable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SeccionSuspensionesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra la tabla con periodo, días, motivo, vigencia y registro', async () => {
    await iniciar([suspension(2, { vigente: true }), suspension(1, { fechaInicio: '2026-03-05', fechaFin: '2026-03-06', dias: 2, motivo: null })]);
    const filas = [...elemento.querySelectorAll('tbody tr')].map((f) =>
      [...f.querySelectorAll('td')].map((td) => td.textContent!.replace(/\s+/g, ' ').trim()),
    );
    expect(filas[0].slice(0, 5)).toEqual(['Del 01/04/2026 – al 10/04/2026', '10', 'Cierre del laboratorio', 'Vigente', '25/03/2026 10:30']);
    expect(filas[1].slice(1, 4)).toEqual(['2', '—', 'No']);
    expect(boton('Registrar suspensión')).toBeDefined();
  });

  it('sin permiso o fuera de ejecución solo consulta y dice por qué', async () => {
    await iniciar([suspension(1)], false);
    expect(boton('Registrar suspensión')).toBeUndefined();
    expect(boton('Corregir')).toBeUndefined();
    expect(elemento.textContent).toContain('Solo consulta.');
  });

  it('valida las fechas obligatorias, el orden y el inicio del contrato antes de enviar', async () => {
    await iniciar([]);
    await clic(boton('Registrar suspensión'));
    await clic(elemento.querySelector<HTMLButtonElement>('.suspensiones__formulario .btn-secundario')!);
    expect(error('suspension-inicio')).toBe('Escriba la fecha de inicio de la suspensión.');
    expect(error('suspension-fin')).toBe('Escriba la fecha de fin de la suspensión.');

    await escribir('suspension-inicio', '2026-02-20');
    await escribir('suspension-fin', '2026-02-10');
    expect(error('suspension-inicio')).toBe('No puede ser anterior al inicio del contrato (01/03/2026).');
    expect(error('suspension-fin')).toBe('No puede ser anterior a la fecha de inicio de la suspensión.');

    await escribir('suspension-motivo', 'x'.repeat(391));
    expect(error('suspension-motivo')).toBe('El motivo admite máximo 390 caracteres.');
    await clic(elemento.querySelector<HTMLButtonElement>('.suspensiones__formulario .btn-secundario')!);
    http.expectNone(url);
  });

  it('registra una suspensión, la ordena la más reciente primero y avisa el cambio', async () => {
    await iniciar([suspension(1, { fechaInicio: '2026-03-05', fechaFin: '2026-03-06', dias: 2 })]);
    await clic(boton('Registrar suspensión'));
    await escribir('suspension-inicio', '2026-04-01');
    await escribir('suspension-fin', '2026-04-10');
    expect(elemento.querySelector('#suspension-fin-ayuda')!.textContent).toContain('10 días de suspensión');
    await escribir('suspension-motivo', '  Cierre del laboratorio  ');
    await clic(elemento.querySelector<HTMLButtonElement>('.suspensiones__formulario .btn-secundario')!);

    const peticion = http.expectOne((r) => r.method === 'POST' && r.url === url);
    expect(peticion.request.body).toEqual({ fechaInicio: '2026-04-01', fechaFin: '2026-04-10', motivo: 'Cierre del laboratorio' });
    peticion.flush(suspension(2));
    await estable();
    expect(lista().map((s) => s.id)).toEqual([2, 1]);
    expect(cambios).toBe(1);
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Suspensión registrada');
    expect(elemento.querySelector('.suspensiones__formulario')).toBeNull();
  });

  it('muestra el rechazo del backend (cruce con otra suspensión o pagos en el periodo)', async () => {
    await iniciar([suspension(1)]);
    await clic(boton('Corregir'));
    expect(campo('suspension-inicio').value).toBe('2026-04-01');
    await escribir('suspension-fin', '2026-04-20');
    await clic(elemento.querySelector<HTMLButtonElement>('.suspensiones__formulario .btn-secundario')!);
    http
      .expectOne((r) => r.method === 'PUT' && r.url === `${url}/1`)
      .flush(
        { codigoError: 'GC-0002', mensaje: 'El contrato tiene pagos registrados en el periodo de la suspensión', codigoHttp: 400 },
        { status: 400, statusText: 'Bad Request' },
      );
    await estable();
    expect(elemento.querySelector('.suspensiones__formulario [role="alert"]')!.textContent).toContain('pagos registrados');
    expect(cambios).toBe(0);
  });

  it('borra con confirmación', async () => {
    await iniciar([suspension(1, { vigente: true })]);
    await clic(boton('Borrar'));
    const modal = elemento.querySelector('#modal-borrar-suspension')!;
    expect(modal.textContent).toContain('01/04/2026');
    expect(modal.textContent).toContain('El contrato vuelve a quedar en ejecución');
    http.expectNone(`${url}/1`);

    await clic(modal.querySelector<HTMLButtonElement>('.btn-primary')!);
    http.expectOne((r) => r.method === 'DELETE' && r.url === `${url}/1`).flush(null, { status: 204, statusText: 'No Content' });
    await estable();
    expect(lista()).toEqual([]);
    expect(cambios).toBe(1);
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Suspensión borrada');
  });
});
