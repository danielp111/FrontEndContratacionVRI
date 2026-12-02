import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';
import { TIPOS } from '@features/terceros/paginas/datos-prueba';
import { cuenta } from '@features/usuarios/paginas/datos-prueba';

import { abogado } from '../datos-prueba';
import { AbogadoFormularioComponent } from './abogado-formulario.component';

describe('AbogadoFormularioComponent', () => {
  const api = environment.apiUrl;
  const url = `${api}/abogados`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = <T extends HTMLElement = HTMLInputElement>(id: string) => raiz().querySelector<T>(`#${id}`)!;
  const error = (id: string) => raiz().querySelector(`#${id}-error`)?.textContent!.trim() ?? '';
  const estable = () => harness.fixture.whenStable();
  const escribir = async (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    await estable();
  };
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await estable();
  };
  const opciones = (id: string) => [...campo<HTMLSelectElement>(id).options].map((o) => o.textContent!.trim());

  /** Abre el formulario y responde las cargas iniciales (las de ADMIN incluyen cuentas y abogados). */
  async function abrir(ruta: string, rol: Rol = 'ADMIN', existente = abogado(5, 'Ana', 'Pérez', { usuarioId: 102 })): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'P', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    await harness.navigateByUrl(ruta);
    http.expectOne(`${api}/catalogos/TIPO_IDENTIFICACION/items`).flush(TIPOS);
    http.expectOne(`${api}/dependencias`).flush([
      { id: 1, nombre: 'Vicerrectoría de Investigaciones', activo: true },
      { id: 2, nombre: 'Rectoría', activo: false },
    ]);
    if (ruta.includes('editar')) {
      http.expectOne(`${url}/5`).flush(existente);
    }
    if (rol === 'ADMIN') {
      http.expectOne(`${api}/usuarios?rol=ABOGADO`).flush([
        cuenta(101, 'Luis Ruiz', 'ABOGADO'),
        cuenta(102, 'Ana Pérez', 'ABOGADO'),
        cuenta(103, 'Inactivo', 'ABOGADO', { activo: false }),
      ]);
      http.expectOne(url).flush([existente]);
    }
    await estable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'abogados', children: [] },
            { path: 'abogados/nuevo', component: AbogadoFormularioComponent },
            { path: 'abogados/:id/editar', component: AbogadoFormularioComponent },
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

  it('ofrece solo cuentas libres y preselecciona la que viene de Usuarios', async () => {
    await abrir('/abogados/nuevo?usuario=101');
    // Ana ya tiene datos de abogado y la cuenta inactiva no se ofrece.
    expect(opciones('abogado-usuarioId')).toEqual(['Elija una cuenta', 'Luis Ruiz — luis@unicauca.edu.co']);
    expect(campo<HTMLSelectElement>('abogado-usuarioId').selectedOptions[0].textContent).toContain('Luis Ruiz');
    // El otro correo institucional es opcional y no se propone con el de la cuenta.
    expect(campo('abogado-correoInstitucional').value).toBe('');
    expect(raiz().querySelector('label[for="abogado-correoInstitucional"]')!.textContent).toContain('Otro correo institucional');
    // Sin NIT (es persona) y con cédula propuesta.
    expect(opciones('abogado-tipoIdentificacionId')).not.toContain('1 NIT');
    expect(campo<HTMLSelectElement>('abogado-tipoIdentificacionId').selectedOptions[0].textContent).toContain('CÉDULA DE CIUDADANÍA');
    // Solo dependencias activas.
    expect(opciones('abogado-dependenciaId')).toEqual(['Sin dependencia', 'Vicerrectoría de Investigaciones']);
  });

  it('valida obligatorios y el correo institucional, y registra al abogado', async () => {
    await abrir('/abogados/nuevo?usuario=101');
    await escribir('abogado-correoInstitucional', 'luis@gmail.com');
    await enviar();
    expect(error('abogado-numeroDocumento')).toBe('Escriba el número de documento.');
    expect(error('abogado-nombres')).toBe('Escriba los nombres.');
    expect(error('abogado-tipoVinculacion')).toBe('Elija el tipo de vinculación.');
    expect(error('abogado-correoInstitucional')).toContain('@unicauca.edu.co');

    await escribir('abogado-numeroDocumento', '1061700');
    await escribir('abogado-nombres', 'Luis');
    await escribir('abogado-apellidos', 'Ruiz');
    await escribir('abogado-correoInstitucional', 'luis@unicauca.edu.co');
    campo('abogado-vinculacion-CONTRATISTA').click();
    await enviar();
    const peticion = http.expectOne(url);
    expect(peticion.request.body).toEqual({
      usuarioId: 101,
      tipoIdentificacionId: 1,
      numeroDocumento: '1061700',
      nombres: 'Luis',
      apellidos: 'Ruiz',
      correoInstitucional: 'luis@unicauca.edu.co',
      telefono: null,
      tarjetaProfesional: null,
      cargo: null,
      tipoVinculacion: 'CONTRATISTA',
      dependenciaId: null,
      fechaIngreso: null,
    });
    peticion.flush(abogado(6, 'Luis', 'Ruiz'));
    await estable();
    expect(TestBed.inject(Router).url).toBe('/abogados');
  });

  it('muestra el documento repetido (409) junto al número', async () => {
    await abrir('/abogados/5/editar');
    expect(campo<HTMLSelectElement>('abogado-usuarioId').selectedOptions[0].textContent).toContain('Ana Pérez');
    await enviar();
    http.expectOne(`${url}/5`).flush(
      { codigoError: 'GC-0003', mensaje: 'Ya existe otro abogado con el número de documento 10610005', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await estable();
    expect(error('abogado-numeroDocumento')).toContain('Ya existe otro abogado');
  });

  it('el vicerrector ve la ficha de solo lectura sin consultar las cuentas', async () => {
    await abrir('/abogados/5/editar', 'VICERRECTOR');
    expect(raiz().querySelector('h1')!.textContent).toContain('Datos del abogado');
    expect(raiz().textContent).toContain('Inicia sesión con ana@unicauca.edu.co');
    expect(campo('abogado-nombres').disabled).toBe(true);
    expect(raiz().querySelector('button[type="submit"]')).toBeNull();
  });
});
