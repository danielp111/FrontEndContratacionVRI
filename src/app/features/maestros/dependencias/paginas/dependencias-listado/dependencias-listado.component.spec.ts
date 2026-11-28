import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '@env/environment';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

import { Dependencia } from '../../modelos/dependencia';
import { DependenciasListadoComponent } from './dependencias-listado.component';

function dependencia(id: number, nombre: string, activo = true): Dependencia {
  return { id, nombre, activo, creadoEn: null, actualizadoEn: null };
}

describe('DependenciasListadoComponent', () => {
  const url = `${environment.apiUrl}/dependencias`;
  let fixture: ComponentFixture<DependenciasListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const filas = () => [...elemento.querySelectorAll('tbody tr')].map((f) => f.querySelector('td')!.textContent!.trim());

  async function iniciar(lista: Dependencia[]): Promise<void> {
    fixture = TestBed.createComponent(DependenciasListadoComponent);
    elemento = fixture.nativeElement;
    http.expectOne(url).flush(lista);
    await fixture.whenStable();
  }

  async function escribir(selector: string, valor: string, evento = 'input'): Promise<void> {
    const campo = elemento.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(evento));
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DependenciasListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pagina de 10 en 10 en el navegador', async () => {
    await iniciar(Array.from({ length: 23 }, (_, i) => dependencia(i + 1, `Dependencia ${String(i + 1).padStart(2, '0')}`)));

    expect(filas().length).toBe(10);
    expect(elemento.textContent).toContain('Mostrando 1 a 10 de 23 dependencias');

    const paginaTres = [...elemento.querySelectorAll<HTMLButtonElement>('.pagination button')].find(
      (b) => b.textContent!.trim() === 'Página 3',
    )!;
    paginaTres.click();
    await fixture.whenStable();

    expect(filas()).toEqual(['Dependencia 21', 'Dependencia 22', 'Dependencia 23']);
    expect(elemento.querySelector('.pagination [aria-current="page"]')!.textContent).toContain('3');
  });

  it('busca sin distinguir mayúsculas ni tildes y filtra por estado', async () => {
    await iniciar([
      dependencia(1, 'Vicerrectoría de Investigaciones'),
      dependencia(2, 'Rectoría'),
      dependencia(3, 'Facultad de Ciencias Agrarias', false),
    ]);

    await escribir('#buscar-dependencia', 'VICERRECTORIA');
    expect(filas()).toEqual(['Vicerrectoría de Investigaciones']);

    await escribir('#buscar-dependencia', '');
    await escribir('#estado-dependencia', 'inactivas', 'change');
    expect(filas()).toEqual(['Facultad de Ciencias Agrarias']);
    expect(elemento.querySelector('tbody .estado-switch')!.textContent!.trim()).toBe('Inactiva');
    expect(elemento.querySelector<HTMLInputElement>('tbody [role="switch"]')!.checked).toBe(false);
  });

  it('inactiva con el interruptor, actualiza la fila y avisa', async () => {
    await iniciar([dependencia(2, 'Rectoría')]);
    const interruptor = elemento.querySelector<HTMLInputElement>('tbody [role="switch"]')!;
    expect(interruptor.checked).toBe(true);
    expect(interruptor.getAttribute('aria-label')).toBe('Dependencia activa: Rectoría');

    // El texto del estado es la etiqueta del interruptor: un clic sobre él también lo cambia.
    const etiqueta = elemento.querySelector<HTMLLabelElement>('tbody .estado-switch')!;
    expect(etiqueta.htmlFor).toBe(interruptor.id);
    // El nombre va en un solo renglón, cortado con "…" si no cabe.
    expect(elemento.querySelector('tbody .nombre')!.classList).toContain('text-truncate');

    etiqueta.click();
    await fixture.whenStable();
    expect(interruptor.disabled).toBe(true);

    http.expectOne(`${url}/2/estado?activo=false`).flush(dependencia(2, 'Rectoría', false));
    await fixture.whenStable();

    expect(interruptor.checked).toBe(false);
    expect(interruptor.disabled).toBe(false);
    expect(elemento.querySelector('tbody .estado-switch')!.textContent!.trim()).toBe('Inactiva');
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Dependencia inactivada');
  });

  it('devuelve el interruptor a su posición si el backend rechaza el cambio', async () => {
    await iniciar([dependencia(2, 'Rectoría', false)]);
    const interruptor = elemento.querySelector<HTMLInputElement>('tbody [role="switch"]')!;

    interruptor.click();
    expect(interruptor.checked).toBe(true);
    http.expectOne(`${url}/2/estado?activo=true`).flush(
      { codigoError: 'GC-0001', mensaje: 'Error del servidor', codigoHttp: 500 },
      { status: 500, statusText: 'Server Error' },
    );
    await fixture.whenStable();

    expect(interruptor.checked).toBe(false);
    expect(elemento.querySelector('tbody .estado-switch')!.textContent!.trim()).toBe('Inactiva');
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('No se pudo activar la dependencia');
  });

  it('edita con un botón de solo ícono con aria-label y tooltip', async () => {
    await iniciar([dependencia(2, 'Rectoría')]);
    const editar = elemento.querySelector<HTMLAnchorElement>('tbody a')!;

    expect(editar.getAttribute('aria-label')).toBe('Editar Rectoría');
    expect(editar.getAttribute('href')).toBe('/2/editar');
    expect(editar.textContent!.trim()).toBe('edit');
    expect(editar.querySelector('.material-symbols-outlined')!.getAttribute('aria-hidden')).toBe('true');

    // El tooltip aparece también con el foco del teclado, no solo con el puntero.
    document.body.appendChild(elemento);
    editar.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('.tooltip .tooltip-inner')?.textContent).toBe('Editar'));
    expect(editar.getAttribute('aria-describedby')).toBe(document.querySelector('.tooltip')!.id);
    elemento.remove();
  });

  it('muestra el mensaje del backend y permite reintentar si la carga falla', async () => {
    fixture = TestBed.createComponent(DependenciasListadoComponent);
    elemento = fixture.nativeElement;
    http.expectOne(url).flush(null, { status: 0, statusText: 'Unknown Error' });
    await fixture.whenStable();

    expect(elemento.querySelector('[role="alert"]')!.textContent).toContain('No se pudo conectar con el servidor');
    elemento.querySelector<HTMLButtonElement>('.btn-secundario')!.click();
    http.expectOne(url).flush([dependencia(1, 'Rectoría')]);
    await fixture.whenStable();
    expect(filas()).toEqual(['Rectoría']);
  });
});
