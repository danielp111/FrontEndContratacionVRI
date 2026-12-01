import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { pagina, resumen } from '../datos-prueba';
import { ESPERA_BUSQUEDA_MS, TercerosListadoComponent } from './terceros-listado.component';

describe('TercerosListadoComponent', () => {
  const url = `${environment.apiUrl}/terceros`;
  let fixture: ComponentFixture<TercerosListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const pendiente = (): TestRequest => http.expectOne((r) => r.url === url);
  const esperarBusqueda = () => new Promise((r) => setTimeout(r, ESPERA_BUSQUEDA_MS + 50));
  const filas = () => [...elemento.querySelectorAll('tbody tr')].map((f) => f.textContent!.replace(/\s+/g, ' ').trim());

  async function iniciar(rol: Rol = 'ADMIN'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    fixture = TestBed.createComponent(TercerosListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    const inicial = pendiente();
    expect(inicial.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=20`);
    inicial.flush(pagina([resumen(1, 'Ana Muñoz'), resumen(2, 'Soluciones SAS', 'JURIDICA')], 45));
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
      imports: [TercerosListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra nombre, documento con DV y naturaleza, con paginación', async () => {
    await iniciar();
    expect(filas()[0]).toContain('Ana Muñoz');
    expect(filas()[1]).toContain('1002-7');
    expect(filas()[1]).toContain('Persona jurídica');
    expect(elemento.querySelector('app-paginador')!.textContent).toContain('Mostrando 1 a 20 de 45 terceros');
  });

  it('busca por nombre y filtra por naturaleza', async () => {
    await iniciar();
    await escribir('#buscar-tercero', 'ana');
    await esperarBusqueda();
    const porNombre = pendiente();
    expect(porNombre.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=20&nombre=ana`);
    porNombre.flush(pagina([]));
    await fixture.whenStable();

    await escribir('#naturaleza-tercero', 'JURIDICA', 'change');
    const ultima = pendiente();
    expect(ultima.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=20&nombre=ana&naturaleza=JURIDICA`);
    ultima.flush(pagina([]));
    await fixture.whenStable();
    expect(elemento.querySelector('.sin-resultados')!.textContent).toContain('No hay terceros que coincidan');
  });

  it('el documento se busca como prefijo', async () => {
    await iniciar();
    await escribir('#buscar-tercero', '1061');
    await esperarBusqueda();
    const porDocumento = pendiente();
    expect(porDocumento.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=20&documento=1061`);
    porDocumento.flush(pagina([]));
  });

  it('inactiva desde el interruptor y avisa', async () => {
    await iniciar();
    elemento.querySelector<HTMLInputElement>('#activo-tercero-1')!.click();
    http.expectOne(`${url}/1/estado?activo=false`).flush({ ...resumen(1, 'Ana Muñoz'), activo: false });
    await fixture.whenStable();
    expect(filas()[0]).toContain('Inactivo');
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Tercero inactivado');
  });

  it('a un rol distinto de ADMIN solo le deja consultar', async () => {
    await iniciar('ABOGADO');
    expect(elemento.querySelector('a[href="/nuevo"]')).toBeNull();
    expect(elemento.textContent).not.toContain('Nuevo tercero');
    expect(elemento.querySelector('[role="switch"]')).toBeNull();
    expect(elemento.querySelector('tbody a')!.getAttribute('aria-label')).toBe('Ver a Ana Muñoz');
  });
});
