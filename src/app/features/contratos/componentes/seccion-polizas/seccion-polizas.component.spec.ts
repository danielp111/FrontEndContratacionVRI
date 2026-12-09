import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { ASEGURADORAS, RIESGOS_ASEGURADOS, TIPOS_GARANTIA, poliza } from '../../datos-prueba';
import { Poliza } from '../../modelos/contrato';
import { ObservacionesContratoEstado } from '../observaciones/observaciones-contrato.estado';
import {
  SeccionPolizasComponent,
  conEspaciosVisibles,
  filtrarRiesgos,
} from './seccion-polizas.component';

describe('SeccionPolizasComponent', () => {
  const api = environment.apiUrl;
  const url = `${api}/contratos/7/polizas`;

  let fixture: ComponentFixture<SeccionPolizasComponent>;
  let http: HttpTestingController;
  let raiz: HTMLElement;

  const estable = () => fixture.whenStable();
  const campo = <T extends HTMLElement = HTMLInputElement>(id: string) =>
    raiz.querySelector<T>(`#${id}`)!;
  const error = (id: string) => raiz.querySelector(`#${id}-error`)?.textContent!.trim() ?? '';
  const boton = (texto: string) =>
    [...raiz.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent!.includes(texto),
    );
  const clic = async (b: HTMLElement | undefined) => {
    b!.click();
    await estable();
  };
  const escribir = async (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    await estable();
  };
  const elegir = async (id: string, texto: string) => {
    const select = campo<HTMLSelectElement>(id);
    const opcion = [...select.options].find((o) => o.textContent!.includes(texto))!;
    select.value = opcion.value;
    select.dispatchEvent(new Event('change'));
    await estable();
  };
  /** Textos de las opciones del buscador de riesgos, cuando ya aparecieron (espera la pausa al escribir). */
  const buscarRiesgos = async (texto: string): Promise<HTMLButtonElement[]> => {
    await escribir('poliza-riesgos', texto);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(
        raiz.querySelector('.resultados__lista, .resultados__estado:not([role="status"])'),
      ).not.toBeNull();
    });
    return [...raiz.querySelectorAll<HTMLButtonElement>('.resultados__opcion')];
  };
  const textoOpcion = (b: HTMLButtonElement) =>
    b.querySelector('.resultados__nombre')!.textContent!;
  /** Las dos líneas de la columna «Garantía SIRECI» de la primera fila, separadas por un espacio. */
  const celdaSireci = () =>
    [...raiz.querySelectorAll('tbody tr:first-child .sireci')]
      .map((s) => s.textContent!.trim())
      .join(' ');
  const riesgoElegido = () => raiz.querySelector('.elegida__nombre')?.textContent ?? null;

  async function montar(polizas: Poliza[] = []): Promise<void> {
    fixture = TestBed.createComponent(SeccionPolizasComponent);
    raiz = fixture.nativeElement;
    fixture.componentRef.setInput('contratoId', 7);
    fixture.componentRef.setInput('aseguradoras', ASEGURADORAS);
    fixture.componentRef.setInput('polizas', polizas);
    await estable();
  }

  /** Abre el formulario (registrar o corregir) y responde las dos listas del SIRECI. */
  async function abrirFormulario(b: HTMLElement | undefined): Promise<void> {
    await clic(b);
    http.expectOne(`${api}/tipos-garantia`).flush(TIPOS_GARANTIA);
    http.expectOne(`${api}/riesgos-asegurados`).flush(RIESGOS_ASEGURADOS);
    await estable();
  }

  const polizas = () => fixture.componentInstance.polizas();

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SeccionPolizasComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), ObservacionesContratoEstado],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('registra una póliza sin tipo de garantía ni riesgos: los envía vacíos', async () => {
    await montar();
    await abrirFormulario(boton('Registrar póliza'));
    expect(
      campo<HTMLSelectElement>('poliza-tipo-garantia').selectedOptions[0].textContent!.trim(),
    ).toBe('Sin especificar');
    await escribir('poliza-numero', 'CU-1');
    await elegir('poliza-aseguradora', 'SEGUROS MUNDIAL');
    await clic(boton('Registrar póliza'));

    const peticion = http.expectOne((r) => r.method === 'POST' && r.url === url);
    expect(peticion.request.body).toEqual({
      numero: 'CU-1',
      aseguradoraId: 71,
      vigenciaHasta: null,
      tipoGarantiaId: null,
      riesgoAseguradoId: null,
    });
    peticion.flush(poliza(1, { numero: 'CU-1' }));
    await estable();
    expect(celdaSireci()).toBe('Tipo: — Riesgos: —');
  });

  it('registra una póliza con tipo de garantía y riesgos, y la muestra en la tabla', async () => {
    await montar();
    await abrirFormulario(boton('Registrar póliza'));
    await escribir('poliza-numero', 'CU-2');
    await elegir('poliza-aseguradora', 'SEGUROS DEL ESTADO');
    await elegir('poliza-tipo-garantia', '1 PÓLIZA');
    const opciones = await buscarRiesgos('cumplimiento');
    expect(opciones.map(textoOpcion)).toEqual(['2 CUMPLIMIENTO']);
    await clic(opciones[0]);
    expect(riesgoElegido()).toBe('2 CUMPLIMIENTO');
    await clic(boton('Registrar póliza'));

    const peticion = http.expectOne((r) => r.method === 'POST' && r.url === url);
    expect(peticion.request.body).toEqual({
      numero: 'CU-2',
      aseguradoraId: 72,
      vigenciaHasta: null,
      tipoGarantiaId: 1,
      riesgoAseguradoId: 102,
    });
    peticion.flush(
      poliza(2, {
        numero: 'CU-2',
        tipoGarantiaId: 1,
        tipoGarantiaEtiqueta: '1 PÓLIZA',
        riesgoAseguradoId: 102,
        riesgoAseguradoEtiqueta: '2 CUMPLIMIENTO',
      }),
    );
    await estable();
    expect(polizas()[0].riesgoAseguradoId).toBe(102);
    const textos = [...raiz.querySelectorAll('tbody .texto-sireci')].map((s) => s.textContent);
    expect(textos).toEqual(['1 PÓLIZA', '2 CUMPLIMIENTO']);
  });

  it('al corregir precarga los valores y el PUT reenvía los que no cambiaron', async () => {
    const actual = poliza(5, {
      numero: 'POL-5',
      aseguradoraId: 72,
      aseguradoraNombre: 'SEGUROS DEL ESTADO',
      vigenciaHasta: '2027-06-30',
      tipoGarantiaId: 2,
      tipoGarantiaEtiqueta: '2 FIDUCIA MERCANTIL EN GARANTÍA',
      riesgoAseguradoId: 143,
      riesgoAseguradoEtiqueta: '43 CUMPLIM+ BUEN MANEJO_CORRECTA INVER  DL ANTICIPO',
    });
    await montar([actual]);
    await abrirFormulario(
      raiz.querySelector<HTMLElement>('button[aria-label="Corregir la póliza POL-5"]')!,
    );
    expect(
      campo<HTMLSelectElement>('poliza-tipo-garantia').selectedOptions[0].textContent!.trim(),
    ).toBe('2 FIDUCIA MERCANTIL EN GARANTÍA');
    // El texto del riesgo se muestra tal cual, con su espacio doble.
    expect(riesgoElegido()).toBe('43 CUMPLIM+ BUEN MANEJO_CORRECTA INVER  DL ANTICIPO');

    // Solo cambia el número: lo demás se reenvía igual.
    await escribir('poliza-numero', 'POL-5A');
    await clic(boton('Guardar corrección'));
    const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === `${url}/5`);
    expect(peticion.request.body).toEqual({
      numero: 'POL-5A',
      aseguradoraId: 72,
      vigenciaHasta: '2027-06-30',
      tipoGarantiaId: 2,
      riesgoAseguradoId: 143,
    });
    peticion.flush({ ...actual, numero: 'POL-5A' });
    await estable();
  });

  it('al corregir cambia el tipo y el riesgo, y luego los quita', async () => {
    const actual = poliza(5, {
      tipoGarantiaId: 1,
      tipoGarantiaEtiqueta: '1 PÓLIZA',
      riesgoAseguradoId: 101,
      riesgoAseguradoEtiqueta: '1 SERIEDAD DE LA OFERTA',
    });
    await montar([actual]);
    await abrirFormulario(
      raiz.querySelector<HTMLElement>('button[aria-label="Corregir la póliza POL-5"]')!,
    );

    // Cambiar: otro tipo y otro riesgo.
    await elegir('poliza-tipo-garantia', '6 NO CONSTITUYÓ GARANTÍAS');
    await clic(raiz.querySelector<HTMLElement>('.elegida button')!); // «Cambiar»
    const opciones = await buscarRiesgos('7');
    await clic(opciones.find((b) => textoOpcion(b).startsWith('7 '))!);
    await clic(boton('Guardar corrección'));
    let peticion = http.expectOne((r) => r.method === 'PUT' && r.url === `${url}/5`);
    expect(peticion.request.body).toMatchObject({ tipoGarantiaId: 6, riesgoAseguradoId: 107 });
    const cambiada = {
      ...actual,
      tipoGarantiaId: 6,
      tipoGarantiaEtiqueta: '6 NO CONSTITUYÓ GARANTÍAS',
      riesgoAseguradoId: 107,
      riesgoAseguradoEtiqueta: '7 CALIDAD_CORRECTO FUNCIONAMIENTO DE LOS BIENES SUMISTRADOS',
    };
    peticion.flush(cambiada);
    await estable();
    // El texto con el error de ortografía del SIRECI se muestra sin corregir.
    expect(raiz.querySelector('tbody')!.textContent).toContain('SUMISTRADOS');

    // Quitar: «Sin especificar» y «Dejar sin especificar». Las listas ya están: no se vuelven a pedir.
    await clic(raiz.querySelector<HTMLElement>('button[aria-label="Corregir la póliza POL-5"]')!);
    await elegir('poliza-tipo-garantia', 'Sin especificar');
    await clic(boton('Dejar sin especificar'));
    expect(riesgoElegido()).toBeNull();
    expect(boton('Dejar sin especificar')).toBeUndefined();
    await clic(boton('Guardar corrección'));
    peticion = http.expectOne((r) => r.method === 'PUT' && r.url === `${url}/5`);
    expect(peticion.request.body).toEqual({
      numero: 'POL-5',
      aseguradoraId: 71,
      vigenciaHasta: '2099-12-31',
      tipoGarantiaId: null,
      riesgoAseguradoId: null,
    });
    peticion.flush({
      ...cambiada,
      tipoGarantiaId: null,
      tipoGarantiaEtiqueta: null,
      riesgoAseguradoId: null,
      riesgoAseguradoEtiqueta: null,
    });
    await estable();
    expect(celdaSireci()).toBe('Tipo: — Riesgos: —');
  });

  it('distingue dos riesgos con el mismo nombre por su código y envía el id del elegido', async () => {
    await montar();
    await abrirFormulario(boton('Registrar póliza'));
    await escribir('poliza-numero', 'CU-3');
    await elegir('poliza-aseguradora', 'SEGUROS MUNDIAL');
    const opciones = await buscarRiesgos('estabil_calidad d obra+ calidad');
    const nombre = 'CUMPLIM+ ESTABIL_CALIDAD D OBRA+ CALIDAD_CORRECTO FUNCIONAM D LOS BIENES SUMIN';
    expect(opciones.map(textoOpcion)).toEqual([`49 ${nombre}`, `50 ${nombre}`]);
    await clic(opciones[1]);
    expect(riesgoElegido()).toBe(`50 ${nombre}`);
    await clic(boton('Registrar póliza'));
    const peticion = http.expectOne((r) => r.method === 'POST' && r.url === url);
    expect(peticion.request.body.riesgoAseguradoId).toBe(150);
    peticion.flush(poliza(3));
    await estable();
  });

  it('busca riesgos por código y por texto sin tildes, y muestra todas las coincidencias', () => {
    expect(filtrarRiesgos(RIESGOS_ASEGURADOS, '4').map((r) => r.codigo)).toEqual([43, 49]);
    expect(filtrarRiesgos(RIESGOS_ASEGURADOS, 'inver  dl').map((r) => r.codigo)).toEqual([43]);
    expect(filtrarRiesgos(RIESGOS_ASEGURADOS, 'cumplim').map((r) => r.codigo)).toEqual([
      2, 43, 49, 50,
    ]);
    expect(filtrarRiesgos(RIESGOS_ASEGURADOS, '  ')).toEqual([]);
  });

  it('en las opciones del selector conserva los espacios dobles sin cambiar el texto', () => {
    expect(conEspaciosVisibles('INVER  DL')).toBe('INVER  DL');
    expect(conEspaciosVisibles('1 PÓLIZA')).toBe('1 PÓLIZA');
  });

  it('muestra junto al campo el 400 del backend y lo quita al cambiar el valor', async () => {
    await montar();
    await abrirFormulario(boton('Registrar póliza'));
    await escribir('poliza-numero', 'CU-4');
    await elegir('poliza-aseguradora', 'SEGUROS MUNDIAL');
    await elegir('poliza-tipo-garantia', '1 PÓLIZA');
    await clic((await buscarRiesgos('1'))[0]);
    await clic(boton('Registrar póliza'));

    http
      .expectOne((r) => r.method === 'POST' && r.url === url)
      .flush(
        {
          codigoError: 'GC-0001',
          mensaje: 'Los datos enviados no son válidos',
          codigoHttp: 400,
          errores: {
            tipoGarantiaId: 'El tipo de garantía con id 1 no existe',
            riesgoAseguradoId: 'La combinación de riesgos asegurados con id 101 no existe',
          },
        },
        { status: 400, statusText: 'Bad Request' },
      );
    await estable();
    expect(error('poliza-tipo-garantia')).toBe('El tipo de garantía con id 1 no existe');
    expect(error('poliza-riesgos')).toBe(
      'La combinación de riesgos asegurados con id 101 no existe',
    );
    expect(campo('poliza-tipo-garantia').classList).toContain('is-invalid');
    expect(raiz.querySelector('.elegida--invalida')).not.toBeNull();
    // Van junto al campo, no como mensaje general del formulario.
    expect(raiz.querySelector('.polizas__formulario > .mensaje-error')).toBeNull();

    await elegir('poliza-tipo-garantia', '2 FIDUCIA');
    expect(error('poliza-tipo-garantia')).toBe('');
    expect(error('poliza-riesgos')).toBe(
      'La combinación de riesgos asegurados con id 101 no existe',
    );
    await clic(boton('Dejar sin especificar'));
    expect(error('poliza-riesgos')).toBe('');
  });

  it('las pólizas sin los campos nuevos se muestran y se corrigen sin error', async () => {
    // Respuesta de antes de los campos del SIRECI: no los trae.
    const antigua = {
      id: 9,
      numero: 'VIEJA-1',
      aseguradoraId: 71,
      aseguradoraNombre: 'SEGUROS MUNDIAL',
      vigenciaHasta: null,
    };
    await montar([antigua as Poliza]);
    expect(celdaSireci()).toBe('Tipo: — Riesgos: —');
    await abrirFormulario(
      raiz.querySelector<HTMLElement>('button[aria-label="Corregir la póliza VIEJA-1"]')!,
    );
    expect(riesgoElegido()).toBeNull();
    await clic(boton('Guardar corrección'));
    const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === `${url}/9`);
    expect(peticion.request.body).toMatchObject({ tipoGarantiaId: null, riesgoAseguradoId: null });
    peticion.flush(poliza(9, { numero: 'VIEJA-1', vigenciaHasta: null }));
    await estable();
  });

  it('si las listas no cargan lo dice, deja guardar sin ellas y permite intentar de nuevo', async () => {
    await montar();
    await clic(boton('Registrar póliza'));
    http.expectOne(`${api}/tipos-garantia`).flush(null, { status: 500, statusText: 'Error' });
    http.match(`${api}/riesgos-asegurados`).forEach((p) => p.flush(RIESGOS_ASEGURADOS));
    await estable();
    expect(raiz.querySelector('.polizas__formulario [role="alert"]')!.textContent).toContain(
      'No se pudieron cargar los tipos de garantía y los riesgos asegurados',
    );
    expect(campo<HTMLSelectElement>('poliza-tipo-garantia').disabled).toBe(true);

    await clic(boton('Intentar de nuevo'));
    http.expectOne(`${api}/tipos-garantia`).flush(TIPOS_GARANTIA);
    http.match(`${api}/riesgos-asegurados`).forEach((p) => p.flush(RIESGOS_ASEGURADOS));
    await estable();
    expect(campo<HTMLSelectElement>('poliza-tipo-garantia').disabled).toBe(false);
    expect(campo<HTMLSelectElement>('poliza-tipo-garantia').options).toHaveLength(
      TIPOS_GARANTIA.length + 1,
    );
  });

  it('solo lectura: muestra las etiquetas y no pide las listas', async () => {
    await montar([
      poliza(1, {
        tipoGarantiaEtiqueta: '1 PÓLIZA',
        riesgoAseguradoEtiqueta: '43 CUMPLIM+ BUEN MANEJO_CORRECTA INVER  DL ANTICIPO',
      }),
    ]);
    fixture.componentRef.setInput('editable', false);
    await estable();
    expect(boton('Registrar póliza')).toBeUndefined();
    expect(boton('Corregir')).toBeUndefined();
    const textos = [...raiz.querySelectorAll('tbody .texto-sireci')].map((s) => s.textContent);
    expect(textos).toEqual(['1 PÓLIZA', '43 CUMPLIM+ BUEN MANEJO_CORRECTA INVER  DL ANTICIPO']);
    http.expectNone(`${api}/tipos-garantia`);
    http.expectNone(`${api}/riesgos-asegurados`);
  });
});
