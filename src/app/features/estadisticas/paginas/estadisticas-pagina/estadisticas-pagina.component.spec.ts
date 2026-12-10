import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';

import { contratoPorFecha, porEstado, porFecha, porFuente, porProyecto } from '../../datos-prueba';
import { rangoDelMes } from '../../modelos/estadistica';
import { EstadisticasPaginaComponent, mesActual } from './estadisticas-pagina.component';

describe('EstadisticasPaginaComponent', () => {
  const url = `${environment.apiUrl}/estadisticas/contratos`;
  const ANIO = new Date().getFullYear();
  const MES = mesActual();
  const { desde, hasta } = rangoDelMes(MES);

  let fixture: ComponentFixture<EstadisticasPaginaComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const estable = () => fixture.whenStable();
  const texto = (selector = ':scope') =>
    elemento.querySelector(selector)!.textContent!.replace(/\s+/g, ' ');
  const filas = (seccion: string) =>
    [...elemento.querySelectorAll(`${seccion} app-tabla-barras tbody tr`)].map((f) =>
      [...f.querySelectorAll('th, td')]
        .map((c) => c.textContent!.trim())
        .filter(Boolean)
        .join(' '),
    );

  /** Responde los tres conteos de la vigencia (o de todos los años con anio null). */
  function responderConteos(anio: number | null, proyectos = porProyecto()): void {
    const conAnio = anio === null ? '' : `?anio=${anio}`;
    const rango = anio === null ? ['2000-01-01', '2100-12-31'] : [`${anio}-01-01`, `${anio}-12-31`];
    http.expectOne(`${url}/por-fuente-financiacion${conAnio}`).flush(porFuente({ anio }));
    http.expectOne(`${url}/por-proyecto${conAnio}`).flush({ ...proyectos, anio });
    http
      .expectOne(`${url}/por-estado?suscripcionDesde=${rango[0]}&suscripcionHasta=${rango[1]}`)
      .flush(porEstado());
  }

  async function iniciar(
    opciones: { rol?: Rol; proyectos?: ReturnType<typeof porProyecto> } = {},
  ): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({
      nombre: 'Prueba',
      correo: 'p@unicauca.edu.co',
      rol: opciones.rol ?? 'ADMIN',
      fotoUrl: null,
    });
    fixture = TestBed.createComponent(EstadisticasPaginaComponent);
    elemento = fixture.nativeElement;
    await estable();
    responderConteos(ANIO, opciones.proyectos);
    http
      .expectOne(`${url}/por-terminacion-pactada?desde=${desde}&hasta=${hasta}`)
      .flush(
        porFecha(
          [contratoPorFecha(3, { fecha: desde }), contratoPorFecha(5, { contratista: null })],
          desde,
          hasta,
        ),
      );
    await estable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [EstadisticasPaginaComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra el resumen y los conteos de la vigencia actual, con barras y porcentajes', async () => {
    await iniciar();
    expect(elemento.querySelectorAll('h1').length).toBe(1);
    expect(elemento.querySelector<HTMLSelectElement>('#est-vigencia')!.value).toBe(String(ANIO));

    const cifras = [...elemento.querySelectorAll('.cifra')].map((c) =>
      [...c.querySelectorAll('span')].map((s) => s.textContent!.trim()).join(' | '),
    );
    expect(cifras).toEqual([
      `10 | contratos en la vigencia ${ANIO} | Números asignados, sin contar los anulados.`,
      '7 | contratos suscritos | Ya están firmados. 3 contratos siguen en trámite.',
      '2 | contratos sin fuente de financiación | Son el 20 % del total. Falta registrar la fuente en el contrato.',
      '1 | contratos sin proyecto asociado | Son el 10 % del total. Revise si deben tener uno.',
    ]);
    expect(elemento.querySelector('.introduccion')).toBeNull();
    expect(elemento.querySelector('#est-vigencia')!.hasAttribute('aria-describedby')).toBe(false);

    // Por estado: los seis estados como insignias, con su cantidad y porcentaje del total suscrito.
    const estados = filas('[aria-labelledby="titulo-estado"]');
    expect(estados).toHaveLength(6);
    expect(estados[2]).toBe('En ejecución 4 57 %');
    expect(
      elemento.querySelector('[aria-labelledby="titulo-estado"] .vri-estado--en-ejecucion'),
    ).not.toBeNull();

    // Por fuente: todas las del catálogo y la fila aparte de los que no tienen fuente.
    expect(filas('[aria-labelledby="titulo-fuente"]')).toEqual([
      'Funcionamiento 0 0 %',
      'Inversión 8 80 %',
      'Sin fuente registrada 2 20 %',
    ]);
    expect(
      elemento.querySelector('[aria-labelledby="titulo-fuente"] .fila-atenuada')!.textContent,
    ).toContain('Sin fuente');

    // La barra mayor ocupa todo el ancho y las demás, en proporción; sin contratos, sin barra.
    const barras = [
      ...elemento.querySelectorAll<HTMLElement>('[aria-labelledby="titulo-fuente"] .barra'),
    ];
    expect(barras[0].querySelector('.barra__relleno')).toBeNull();
    expect(barras[1].querySelector<HTMLElement>('.barra__relleno')!.style.width).toBe('100%');
    expect(barras[2].querySelector<HTMLElement>('.barra__relleno')!.style.width).toBe('25%');
    expect(barras[0].getAttribute('aria-hidden')).toBe('true');

    expect(filas('[aria-labelledby="titulo-proyecto"]')).toEqual([
      '5000 · Proyecto 1 2 20 %',
      '5001 · Proyecto 2 1 10 %',
    ]);
  });

  it('los textos dicen la vigencia elegida aunque la respuesta no traiga el año', async () => {
    await iniciar();
    const vigencia = elemento.querySelector<HTMLSelectElement>('#est-vigencia')!;
    vigencia.value = String(ANIO - 1);
    vigencia.dispatchEvent(new Event('change'));
    await estable();
    const conAnio = `?anio=${ANIO - 1}`;
    http
      .expectOne(`${url}/por-fuente-financiacion${conAnio}`)
      .flush({ ...porFuente(), anio: undefined });
    http.expectOne(`${url}/por-proyecto${conAnio}`).flush({ ...porProyecto(), anio: undefined });
    http
      .expectOne(
        `${url}/por-estado?suscripcionDesde=${ANIO - 1}-01-01&suscripcionHasta=${ANIO - 1}-12-31`,
      )
      .flush(porEstado());
    await estable();
    expect(texto('.cifras')).toContain(`contratos en la vigencia ${ANIO - 1}`);
    expect(texto('#titulo-estado + .ayuda')).toContain(`suscritos en la vigencia ${ANIO - 1}`);
  });

  it('con «Todos los años» vuelve a pedir los conteos sin vigencia', async () => {
    await iniciar();
    const vigencia = elemento.querySelector<HTMLSelectElement>('#est-vigencia')!;
    vigencia.value = '';
    vigencia.dispatchEvent(new Event('change'));
    await estable();
    responderConteos(null);
    await estable();
    expect(texto('.cifras')).toContain('contratos en todas las vigencias');
    expect(texto('#titulo-estado + .ayuda')).toContain('suscritos en todos los años');
  });

  describe('por proyecto', () => {
    const seccion = '[aria-labelledby="titulo-proyecto"]';
    const etiquetas = () => filas(seccion).map((f) => f.split(' · ')[0]);
    const buscar = async (valor: string) => {
      const campo = elemento.querySelector<HTMLInputElement>('#buscar-proyecto')!;
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
      await estable();
    };
    const boton = (textoBoton: string) =>
      [...elemento.querySelectorAll<HTMLButtonElement>(`${seccion} button`)].find((b) =>
        b.textContent!.includes(textoBoton),
      )!;

    it('ordena de más a menos contratos (por código si empatan) y pagina de 10 en 10', async () => {
      // 25 proyectos en desorden: el 5000 tiene 1 contrato, el 5024 tiene 25.
      const proyectos = Array.from({ length: 25 }, (_, i) => ({
        id: 5000 + ((i * 7) % 25),
        nombre: `Proyecto ${(i * 7) % 25}`,
        cantidad: ((i * 7) % 25) + 1,
      }));
      proyectos.push({ id: 4999, nombre: 'Empate', cantidad: 25 });
      await iniciar({ proyectos: porProyecto(0, { proyectos, totalContratos: 400 }) });

      expect(etiquetas()).toEqual([
        '4999',
        '5024',
        '5023',
        '5022',
        '5021',
        '5020',
        '5019',
        '5018',
        '5017',
        '5016',
      ]);
      expect(texto(`${seccion} .paginador__resumen`)).toContain('Mostrando 1 a 10 de 26 proyectos');
      // La barra se mide contra el mayor de toda la lista, no de la página.
      const anchos = () =>
        [...elemento.querySelectorAll<HTMLElement>(`${seccion} .barra__relleno`)].map(
          (b) => b.style.width,
        );
      expect(anchos()[0]).toBe('100%');
      boton('Página siguiente').click();
      await estable();
      expect(etiquetas()[0]).toBe('5015');
      expect(anchos()[0]).toBe('64%');

      const tamanio = elemento.querySelector<HTMLSelectElement>(`${seccion} .paginador select`)!;
      expect([...tamanio.options].map((o) => o.value)).toEqual(['10', '20']);
      tamanio.value = '20';
      tamanio.dispatchEvent(new Event('change'));
      await estable();
      expect(filas(seccion)).toHaveLength(20);
      expect(texto(`${seccion} .paginador__resumen`)).toContain('Mostrando 1 a 20 de 26 proyectos');
    });

    it('busca por código o nombre sin tildes y vuelve a la primera página', async () => {
      const proyectos = Array.from({ length: 15 }, (_, i) => ({
        id: 6000 + i,
        nombre: i === 12 ? 'Biodiversidad del Macizo Colombiano' : `Investigación ${i}`,
        cantidad: 20 - i,
      }));
      await iniciar({ proyectos: porProyecto(0, { proyectos }) });
      boton('Página siguiente').click();
      await estable();

      await buscar('MACIZO colombiano');
      expect(filas(seccion)).toEqual(['6012 · Biodiversidad del Macizo Colombiano 8 80 %']);
      expect(texto(`${seccion} .paginador__resumen`)).toContain('Mostrando 1 a 1 de 1 proyectos');

      await buscar('investigacion');
      expect(filas(seccion)).toHaveLength(10);
      expect(etiquetas()[0]).toBe('6000');

      await buscar('6014');
      expect(etiquetas()).toEqual(['6014']);

      await buscar('no existe');
      expect(elemento.querySelector(`${seccion} app-tabla-barras`)).toBeNull();
      expect(texto(seccion)).toContain('Ningún proyecto coincide con «no existe»');
      boton('Limpiar búsqueda').click();
      await estable();
      expect(filas(seccion)).toHaveLength(10);
      expect(elemento.querySelector<HTMLInputElement>('#buscar-proyecto')!.value).toBe('');
    });

    it('sin proyectos con contratos no muestra el buscador', async () => {
      await iniciar({ proyectos: porProyecto(0, { sinProyecto: 10 }) });
      expect(elemento.querySelector('#buscar-proyecto')).toBeNull();
      expect(texto(seccion)).toContain('No hay contratos con proyecto en la vigencia');
    });
  });

  it('lista los contratos que terminan en el mes y cambia a la terminación efectiva', async () => {
    await iniciar();
    const terminaciones = '.terminaciones';
    expect(texto(terminaciones)).toContain('2 contratos con vencimiento del plazo en');
    const filasTabla = elemento.querySelectorAll('.tabla-terminaciones tbody tr');
    expect(filasTabla).toHaveLength(2);
    // El ADMIN abre el expediente desde el número.
    const enlace = filasTabla[0].querySelector<HTMLAnchorElement>('a.numero-contrato')!;
    expect(enlace.textContent).toBe('6.1-17.13/003');
    expect(enlace.getAttribute('href')).toBe('/contratos/3');
    expect(filasTabla[1].textContent).toContain('Sin contratista');
    expect(filasTabla[1].querySelector('.vri-estado--en-ejecucion')!.textContent).toBe(
      'En ejecución',
    );

    elemento.querySelector<HTMLInputElement>('#est-tipo-real')!.click();
    await estable();
    http
      .expectOne(`${url}/por-terminacion?desde=${desde}&hasta=${hasta}`)
      .flush(porFecha([], desde, hasta));
    await estable();
    expect(texto(terminaciones)).toContain('0 contratos con terminación efectiva en');
    expect(elemento.querySelector('.tabla-terminaciones')).toBeNull();

    // Otro mes.
    const mes = elemento.querySelector<HTMLInputElement>('#est-mes')!;
    mes.value = '2027-02';
    mes.dispatchEvent(new Event('input'));
    await estable();
    http
      .expectOne(`${url}/por-terminacion?desde=2027-02-01&hasta=2027-02-28`)
      .flush(porFecha([contratoPorFecha(9)], '2027-02-01', '2027-02-28'));
    await estable();
    expect(texto(terminaciones)).toContain('1 contrato con terminación efectiva en febrero de 2027');
  });

  it('pagina los contratos que terminan en el mes y vuelve a la primera página al cambiar la consulta', async () => {
    await iniciar();
    const numeros = () =>
      [...elemento.querySelectorAll('.tabla-terminaciones tbody .numero-contrato')].map((n) =>
        n.textContent!.trim(),
      );
    const resumen = () => texto('.terminaciones .paginador__resumen');
    const contratos = Array.from({ length: 25 }, (_, i) => contratoPorFecha(i + 1));

    elemento.querySelector<HTMLInputElement>('#est-tipo-real')!.click();
    await estable();
    http
      .expectOne(`${url}/por-terminacion?desde=${desde}&hasta=${hasta}`)
      .flush(porFecha(contratos, desde, hasta));
    await estable();
    expect(numeros()).toHaveLength(10);
    expect(numeros()[0]).toBe('6.1-17.13/001');
    expect(resumen()).toContain('Mostrando 1 a 10 de 25 contratos');

    [...elemento.querySelectorAll<HTMLButtonElement>('.terminaciones .page-link')]
      .find((b) => b.textContent!.includes('3'))!
      .click();
    await estable();
    expect(numeros()).toEqual([
      '6.1-17.13/021',
      '6.1-17.13/022',
      '6.1-17.13/023',
      '6.1-17.13/024',
      '6.1-17.13/025',
    ]);

    const tamanio = elemento.querySelector<HTMLSelectElement>('.terminaciones .paginador select')!;
    expect([...tamanio.options].map((o) => o.value)).toEqual(['10', '20']);

    elemento.querySelector<HTMLInputElement>('#est-tipo-pactada')!.click();
    await estable();
    http
      .expectOne(`${url}/por-terminacion-pactada?desde=${desde}&hasta=${hasta}`)
      .flush(porFecha(contratos, desde, hasta));
    await estable();
    expect(numeros()[0]).toBe('6.1-17.13/001');
    expect(resumen()).toContain('Mostrando 1 a 10 de 25 contratos');
  });

  it('el abogado ve los números sin enlace al expediente', async () => {
    await iniciar({ rol: 'ABOGADO' });
    expect(elemento.querySelector('.tabla-terminaciones a')).toBeNull();
    expect(texto('.tabla-terminaciones')).toContain('6.1-17.13/003');
  });

  it('si falla la carga lo dice y permite intentar de nuevo', async () => {
    TestBed.inject(UsuarioActualService).establecer({
      nombre: 'P',
      correo: 'p@unicauca.edu.co',
      rol: 'ADMIN',
      fotoUrl: null,
    });
    fixture = TestBed.createComponent(EstadisticasPaginaComponent);
    elemento = fixture.nativeElement;
    await estable();
    http.expectOne(`${url}/por-proyecto?anio=${ANIO}`).flush(porProyecto());
    http
      .expectOne(`${url}/por-estado?suscripcionDesde=${ANIO}-01-01&suscripcionHasta=${ANIO}-12-31`)
      .flush(porEstado());
    http
      .expectOne(`${url}/por-terminacion-pactada?desde=${desde}&hasta=${hasta}`)
      .flush(porFecha([]));
    http
      .expectOne(`${url}/por-fuente-financiacion?anio=${ANIO}`)
      .flush({ mensaje: 'Error del servidor' }, { status: 500, statusText: 'Error' });
    await estable();
    expect(texto('.vri-alerta--error')).toContain('No se pudieron cargar las estadísticas');

    [...elemento.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent!.includes('Intentar de nuevo'))!
      .click();
    await estable();
    responderConteos(ANIO);
    await estable();
    expect(elemento.querySelector('.vri-alerta--error')).toBeNull();
    expect(elemento.querySelectorAll('.cifra')).toHaveLength(4);
  });
});
