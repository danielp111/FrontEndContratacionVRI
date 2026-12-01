import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';
import { esperarPeticion } from '@shared/utilidades/pruebas';

import { ANA, CC, EMPRESA, NIT, TIPOS, pagina, resumen } from '../datos-prueba';
import { TerceroFormularioComponent } from './tercero-formulario.component';

describe('TerceroFormularioComponent', () => {
  const url = `${environment.apiUrl}/terceros`;
  const urlTipos = `${environment.apiUrl}/catalogos/TIPO_IDENTIFICACION/items`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = <T extends HTMLElement = HTMLInputElement>(id: string) => raiz().querySelector<T>(`#${id}`)!;
  const error = (c: string) => raiz().querySelector(`#tercero-${c}-error`)?.textContent!.trim() ?? '';
  const estable = () => harness.fixture.whenStable();
  const escribir = async (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    await estable();
  };
  const elegir = async (id: string, indice: number) => {
    const selector = campo<HTMLSelectElement>(id);
    selector.selectedIndex = indice;
    selector.dispatchEvent(new Event('change'));
    await estable();
  };
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await estable();
  };
  const opciones = () => [...campo<HTMLSelectElement>('tercero-tipoIdentificacionId').options].map((o) => o.textContent!.trim());

  async function abrir(ruta: string, rol: Rol = 'ADMIN'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    await harness.navigateByUrl(ruta);
    http.expectOne(urlTipos).flush(TIPOS);
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'terceros', children: [] },
            { path: 'terceros/nuevo', component: TerceroFormularioComponent },
            { path: 'terceros/:id/editar', component: TerceroFormularioComponent },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('persona natural: propone cédula, no ofrece NIT y valida obligatorios y fechas', async () => {
    await abrir('/terceros/nuevo');
    await estable();
    expect(campo<HTMLSelectElement>('tercero-tipoIdentificacionId').selectedOptions[0].textContent).toContain(CC.nombre);
    // Sin NIT (persona natural) ni el tipo inactivo.
    expect(opciones()).toEqual(['Elija un tipo', '2 RUT - REGISTRO ÚNICO TRIBUTARIO', '3 CÉDULA DE CIUDADANÍA']);

    await escribir('tercero-fechaNacimiento', '1990-05-20');
    await escribir('tercero-fechaExpedicion', '1985-01-01');
    await escribir('tercero-telefono', '312-abc');
    await enviar();
    expect(error('numeroDocumento')).toBe('Escriba el número de documento.');
    expect(error('nombres')).toBe('Escriba los nombres.');
    expect(error('apellidos')).toBe('Escriba los apellidos.');
    expect(error('fechaExpedicion')).toContain('no puede ser anterior a la fecha de nacimiento');
    expect(error('telefono')).toContain('Use solo números');
    expect(campo('tercero-edad').value).toMatch(/^\d+ años$/);
    expect(document.activeElement?.id).toBe('tercero-numeroDocumento');
    http.expectNone(`${url}/naturales`);
  });

  it('crea una persona natural (también el abogado) y envía los opcionales vacíos como null', async () => {
    await abrir('/terceros/nuevo', 'ABOGADO');
    await estable();
    await escribir('tercero-numeroDocumento', ' 1061abc ');
    await escribir('tercero-nombres', ' Ana ');
    await escribir('tercero-apellidos', 'Muñoz');
    await escribir('tercero-correo', 'ana@correo.com');
    await enviar();
    const peticion = http.expectOne(`${url}/naturales`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      tipoIdentificacionId: CC.id,
      numeroDocumento: '1061ABC',
      correo: 'ana@correo.com',
      direccion: null,
      telefono: null,
      celular: null,
      nombres: 'Ana',
      apellidos: 'Muñoz',
      fechaNacimiento: null,
      ciudadNacimiento: null,
      fechaExpedicion: null,
      lugarExpedicion: null,
      profesion: null,
      tarjetaProfesional: null,
      entidadTarjeta: null,
      correoInstitucional: null,
    });
    peticion.flush(ANA);
    await estable();
    expect(TestBed.inject(Router).url).toBe('/terceros');
  });

  it('persona jurídica: propone NIT, calcula el DV, elige representante y muestra el documento repetido (409)', async () => {
    await abrir('/terceros/nuevo');
    await estable();
    campo('naturaleza-juridica').click();
    await estable();
    expect(campo<HTMLSelectElement>('tercero-tipoIdentificacionId').selectedOptions[0].textContent).toContain(NIT.nombre);

    await escribir('tercero-numeroDocumento', '900.123.456');
    await enviar();
    expect(error('numeroDocumento')).toContain('El NIT lleva solo dígitos');
    expect(error('razonSocial')).toBe('Escriba la razón social.');

    await escribir('tercero-numeroDocumento', '900123456');
    expect(campo('tercero-dv').value).toBe('8');
    expect(campo('tercero-dv').readOnly).toBe(true);
    await escribir('tercero-razonSocial', 'Soluciones SAS');
    campo('tercero-consorcio').click();

    await escribir('tercero-representanteLegal', 'ana');
    const busqueda = await esperarPeticion(http, (r) => r.url === url);
    expect(busqueda.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=8&nombre=ana&naturaleza=NATURAL&activo=true`);
    busqueda.flush(pagina([resumen(7, 'Ana Muñoz')]));
    await estable();
    raiz().querySelector<HTMLButtonElement>('.resultados__opcion')!.click();
    await estable();
    expect(raiz().querySelector('.elegida')!.textContent).toContain('Ana Muñoz');

    await enviar();
    const peticion = http.expectOne(`${url}/juridicas`);
    expect(peticion.request.body).toEqual(
      expect.objectContaining({
        tipoIdentificacionId: NIT.id,
        numeroDocumento: '900123456',
        razonSocial: 'Soluciones SAS',
        representanteLegalId: 7,
        esConsorcioUnionTemporal: true,
      }),
    );
    expect(peticion.request.body).not.toHaveProperty('nombres');
    peticion.flush(
      { codigoError: 'GC-0003', mensaje: 'Ya existe un tercero con 1 NIT número 900123456', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await estable();
    expect(error('numeroDocumento')).toBe('Ya existe un tercero con 1 NIT número 900123456');
  });

  it('al editar fija la naturaleza, llena los datos y guarda con PUT', async () => {
    await abrir('/terceros/9/editar');
    http.expectOne(`${url}/9`).flush(EMPRESA);
    await estable();
    expect(campo('naturaleza-juridica')).toBeNull();
    expect(raiz().querySelector('.naturaleza-fija')!.textContent).toContain('Persona jurídica');
    expect(campo('tercero-razonSocial').value).toBe('Soluciones SAS');
    expect(campo('tercero-dv').value).toBe('8');
    expect(raiz().querySelector('.elegida')!.textContent).toContain('Ana Muñoz');

    // Quitar el representante lo envía como null.
    raiz().querySelector<HTMLButtonElement>('.elegida button')!.click();
    await estable();
    await enviar();
    const peticion = http.expectOne(`${url}/juridicas/9`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body.representanteLegalId).toBeNull();
    peticion.flush(
      { codigoError: 'GC-0002', mensaje: 'El tercero 9 es persona JURIDICA; la naturaleza no se puede cambiar', codigoHttp: 400 },
      { status: 400, statusText: 'Bad Request' },
    );
    await estable();
    // Un error sin campo se muestra como notificación, no junto a un campo.
    expect(raiz().querySelectorAll('.invalid-feedback.d-block').length).toBe(0);
  });

  it('el vicerrector no puede crear terceros', async () => {
    await abrir('/terceros/nuevo', 'VICERRECTOR');
    await estable();
    expect(raiz().textContent).toContain('Su rol no puede registrar terceros');
    expect(raiz().querySelector('form')).toBeNull();
  });

  it('el abogado ve un tercero existente, pero no lo puede editar', async () => {
    await abrir('/terceros/7/editar', 'ABOGADO');
    http.expectOne(`${url}/7`).flush(ANA);
    await estable();
    expect(raiz().querySelector('h1')!.textContent).toContain('Datos del tercero');
    expect(campo('tercero-nombres').disabled).toBe(true);
    expect(campo('tercero-nombres').value).toBe('Ana');
    expect(raiz().querySelector('button[type="submit"]')).toBeNull();
  });
});
