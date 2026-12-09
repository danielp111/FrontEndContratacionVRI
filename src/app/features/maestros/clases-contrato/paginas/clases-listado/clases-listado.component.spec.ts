import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { AmbitoClase, ClaseContrato } from '../../modelos/clase-contrato';
import { ClasesListadoComponent } from './clases-listado.component';

function clase(id: number, ambito: AmbitoClase, codigo: number, nombre: string, activo = true): ClaseContrato {
  return {
    id,
    codigoSireci: codigo,
    nombre,
    ambito,
    etiqueta: `${codigo} ${nombre}`,
    esOtros: ambito === 'CONTRATO' && codigo === 30,
    activo,
    creadoEn: null,
    actualizadoEn: null,
  };
}

const CLASES = [
  clase(23, 'CONTRATO', 23, 'PRESTACIÓN DE SERVICIOS'),
  clase(30, 'CONTRATO', 30, 'OTROS'),
  clase(31, 'CONVENIO', 1, 'CONTRATO / CONVENIO INTERADMINISTRATIVO'),
];

describe('ClasesListadoComponent', () => {
  const url = `${environment.apiUrl}/clases-contrato`;
  let fixture: ComponentFixture<ClasesListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const codigos = () => [...elemento.querySelectorAll('tbody td.codigo-sireci')].map((c) => c.textContent!.trim());

  async function iniciar(lista: ClaseContrato[]): Promise<void> {
    fixture = TestBed.createComponent(ClasesListadoComponent);
    elemento = fixture.nativeElement;
    http.expectOne(url).flush(lista);
    await fixture.whenStable();
  }

  async function cambiar(selector: string, valor?: string): Promise<void> {
    const campo = elemento.querySelector<HTMLInputElement>(selector)!;
    if (campo.type === 'radio') {
      campo.click();
    } else {
      campo.value = valor!;
      campo.dispatchEvent(new Event(campo.tagName === 'SELECT' ? 'change' : 'input'));
    }
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ClasesListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra todas las clases, cuenta por ámbito y marca 30 OTROS', async () => {
    await iniciar(CLASES);
    expect(codigos()).toEqual(['23', '30', '1']);
    expect(elemento.querySelector('label[for="ambito-contrato"]')!.textContent).toContain('Contrato (2)');
    expect(elemento.querySelector('label[for="ambito-convenio"]')!.textContent).toContain('Convenio (1)');
    const filas = elemento.querySelectorAll('tbody tr');
    expect(filas[1].textContent).toContain('Exige describir la clase');
    expect(filas[0].textContent).not.toContain('Exige describir la clase');
  });

  it('filtra por ámbito, busca sin tildes y por estado', async () => {
    await iniciar([...CLASES, clase(40, 'CONTRATO', 5, 'COMPRAVENTA', false)]);
    await cambiar('#ambito-convenio');
    expect(codigos()).toEqual(['1']);

    await cambiar('#ambito-todos');
    await cambiar('#buscar-clase', 'prestacion');
    expect(codigos()).toEqual(['23']);

    await cambiar('#buscar-clase', '');
    await cambiar('#estado-clase', 'inactivos');
    expect(codigos()).toEqual(['5']);
  });

  it('inactiva con el interruptor y lo devuelve si el backend falla', async () => {
    await iniciar([CLASES[0]]);
    const interruptor = elemento.querySelector<HTMLInputElement>('tbody [role="switch"]')!;
    expect(interruptor.getAttribute('aria-label')).toBe('Clase activa: 23 PRESTACIÓN DE SERVICIOS (Contrato)');

    interruptor.click();
    http.expectOne(`${url}/23/estado?activo=false`).flush({ ...CLASES[0], activo: false });
    await fixture.whenStable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Clase inactivada');

    interruptor.click();
    http.expectOne(`${url}/23/estado?activo=true`).flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(interruptor.checked).toBe(false);
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('No se pudo activar la clase');
  });

  it('muestra el error de carga y permite reintentar', async () => {
    fixture = TestBed.createComponent(ClasesListadoComponent);
    elemento = fixture.nativeElement;
    http.expectOne(url).flush(null, { status: 0, statusText: 'Unknown Error' });
    await fixture.whenStable();
    expect(elemento.querySelector('[role="alert"]')!.textContent).toContain('No se pudo conectar');

    elemento.querySelector<HTMLButtonElement>('.vri-alerta + .btn-secundario')!.click();
    http.expectOne(url).flush(CLASES);
    await fixture.whenStable();
    expect(codigos()).toEqual(['23', '30', '1']);
  });

  it('muestra 10 clases por página y al cambiar el ámbito vuelve a la primera', async () => {
    const contratos = Array.from({ length: 12 }, (_, i) => clase(i + 1, 'CONTRATO', i + 1, `CLASE ${i + 1}`));
    await iniciar([...contratos, clase(31, 'CONVENIO', 1, 'CONVENIO')]);
    expect(codigos().length).toBe(10);
    expect(elemento.querySelector('.paginador__resumen')!.textContent).toContain('Mostrando 1 a 10 de 13 clases');

    elemento.querySelector<HTMLButtonElement>('.pagination li:last-child button')!.click();
    await fixture.whenStable();
    expect(codigos()).toEqual(['11', '12', '1']);

    await cambiar('#ambito-contrato');
    expect(codigos()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });
});
