import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { Catalogo } from '../../modelos/catalogo';
import { CatalogosListadoComponent } from './catalogos-listado.component';

function catalogo(codigo: string, nombre: string, activo = true): Catalogo {
  return { id: 1, codigo, nombre, descripcion: null, activo, creadoEn: null, actualizadoEn: null };
}

describe('CatalogosListadoComponent', () => {
  const url = `${environment.apiUrl}/catalogos`;
  let fixture: ComponentFixture<CatalogosListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const nombres = () => [...elemento.querySelectorAll('tbody a.nombre')].map((c) => c.textContent!.trim());

  async function iniciar(lista: Catalogo[]): Promise<void> {
    fixture = TestBed.createComponent(CatalogosListadoComponent);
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
      imports: [CatalogosListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista los catálogos, marca los del sistema y enlaza a sus opciones', async () => {
    await iniciar([catalogo('ASEGURADORA', 'Aseguradora'), catalogo('OTRA_LISTA', 'Otra lista')]);
    expect(nombres()).toEqual(['Aseguradora', 'Otra lista']);
    const filas = elemento.querySelectorAll('tbody tr');
    expect(filas[0].textContent).toContain('Usada por el sistema');
    expect(filas[1].textContent).not.toContain('Usada por el sistema');
    expect(elemento.querySelector('tbody a.nombre')!.getAttribute('href')).toBe('/ASEGURADORA');
  });

  it('busca sin tildes por código o nombre y filtra por estado', async () => {
    await iniciar([
      catalogo('TIPO_IDENTIFICACION', 'Tipo de identificación'),
      catalogo('ASEGURADORA', 'Aseguradora', false),
    ]);
    await escribir('#buscar-catalogo', 'identificacion');
    expect(nombres()).toEqual(['Tipo de identificación']);

    await escribir('#buscar-catalogo', '');
    await escribir('#estado-catalogo', 'inactivos', 'change');
    expect(nombres()).toEqual(['Aseguradora']);

    await escribir('#buscar-catalogo', 'zzz');
    expect(elemento.querySelector('.sin-resultados')!.textContent).toContain('No hay listas que coincidan');
  });

  it('avisa al inactivar una lista que usa el sistema y revierte si falla', async () => {
    await iniciar([catalogo('TIPO_ANTICIPO', 'Tipo de anticipo')]);
    const interruptor = elemento.querySelector<HTMLInputElement>('tbody [role="switch"]')!;

    interruptor.click();
    http.expectOne(`${url}/TIPO_ANTICIPO/estado?activo=false`).flush(catalogo('TIPO_ANTICIPO', 'Tipo de anticipo', false));
    await fixture.whenStable();
    const aviso = TestBed.inject(NotificacionService).actual();
    expect(aviso).toMatchObject({ tipo: 'advertencia', titulo: 'Lista inactivada' });
    expect(aviso?.texto).toContain('quedarán vacíos en contratos');

    interruptor.click();
    http.expectOne(`${url}/TIPO_ANTICIPO/estado?activo=true`).flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(interruptor.checked).toBe(false);
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('No se pudo activar la lista');
  });
});
