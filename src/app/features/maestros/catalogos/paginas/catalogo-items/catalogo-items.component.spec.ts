import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { Catalogo, CatalogoItem } from '../../modelos/catalogo';
import { CatalogoItemsComponent } from './catalogo-items.component';

const TIPO_ID: Catalogo = {
  id: 1,
  codigo: 'TIPO_IDENTIFICACION',
  nombre: 'Tipo de identificación',
  descripcion: null,
  activo: true,
  creadoEn: null,
  actualizadoEn: null,
};

function item(id: number, codigo: string, sireci: string | null, nombre: string, activo = true): CatalogoItem {
  return {
    id,
    catalogo: 'TIPO_IDENTIFICACION',
    codigo,
    codigoSireci: sireci,
    nombre,
    etiqueta: sireci ? `${sireci} ${nombre}` : nombre,
    orden: id,
    activo,
    creadoEn: null,
    actualizadoEn: null,
  };
}

describe('CatalogoItemsComponent', () => {
  const url = `${environment.apiUrl}/catalogos/TIPO_IDENTIFICACION`;
  let fixture: ComponentFixture<CatalogoItemsComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const codigos = () => [...elemento.querySelectorAll('tbody .codigo')].map((c) => c.textContent!.trim());

  async function iniciar(catalogo: Catalogo, items: CatalogoItem[]): Promise<void> {
    fixture = TestBed.createComponent(CatalogoItemsComponent);
    fixture.componentRef.setInput('codigo', 'TIPO_IDENTIFICACION');
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(url).flush(catalogo);
    http.expectOne(`${url}/items`).flush(items);
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CatalogoItemsComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra la lista y sus opciones en el orden del backend', async () => {
    await iniciar(TIPO_ID, [item(1, 'NIT', '1', 'NIT'), item(3, 'CC', '3', 'CÉDULA DE CIUDADANÍA')]);
    expect(elemento.querySelector('h1')!.textContent).toContain('Tipo de identificación');
    expect(elemento.textContent).toContain('El sistema usa esta lista en terceros y abogados');
    expect(codigos()).toEqual(['NIT', 'CC']);
  });

  it('busca por código SIRECI o nombre sin tildes', async () => {
    await iniciar(TIPO_ID, [item(1, 'NIT', '1', 'NIT'), item(3, 'CC', '3', 'CÉDULA DE CIUDADANÍA')]);
    const buscar = elemento.querySelector<HTMLInputElement>('#buscar-item')!;
    buscar.value = 'cedula';
    buscar.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(codigos()).toEqual(['CC']);
  });

  it('advierte si la lista está inactiva', async () => {
    await iniciar({ ...TIPO_ID, activo: false }, []);
    expect(elemento.querySelector('.vri-alerta--advertencia')!.textContent).toContain('La lista está inactiva');
    expect(elemento.querySelector('.sin-resultados')!.textContent).toContain('aún no tiene opciones');
  });

  it('inactiva una opción con el interruptor', async () => {
    await iniciar(TIPO_ID, [item(4, 'CE', '4', 'CÉDULA DE EXTRANJERÍA')]);
    elemento.querySelector<HTMLInputElement>('tbody [role="switch"]')!.click();
    http.expectOne(`${url}/items/4/estado?activo=false`).flush(item(4, 'CE', '4', 'CÉDULA DE EXTRANJERÍA', false));
    await fixture.whenStable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Opción inactivada');
    expect(elemento.querySelector('tbody .estado-switch')!.textContent!.trim()).toBe('Inactiva');
  });

  it('muestra el error si la lista no existe', async () => {
    fixture = TestBed.createComponent(CatalogoItemsComponent);
    fixture.componentRef.setInput('codigo', 'TIPO_IDENTIFICACION');
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(url).flush(
      { codigoError: 'GC-0002', mensaje: 'No existe el catálogo TIPO_IDENTIFICACION', codigoHttp: 404 },
      { status: 404, statusText: 'Not Found' },
    );
    http.expectOne(`${url}/items`);
    await fixture.whenStable();
    expect(elemento.querySelector('[role="alert"]')!.textContent).toContain('No existe el catálogo');
    expect(elemento.querySelector('.btn-secundario')).toBeNull();
  });
});
