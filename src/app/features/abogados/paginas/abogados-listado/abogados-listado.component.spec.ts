import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';

import { abogado } from '../datos-prueba';
import { AbogadosListadoComponent } from './abogados-listado.component';

describe('AbogadosListadoComponent', () => {
  const url = `${environment.apiUrl}/abogados`;
  let fixture: ComponentFixture<AbogadosListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const filas = () => [...elemento.querySelectorAll('tbody tr')].map((f) => f.textContent!.replace(/\s+/g, ' ').trim());

  async function iniciar(rol: Rol): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'P', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    fixture = TestBed.createComponent(AbogadosListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(url).flush([
      abogado(1, 'Ana', 'Pérez', { cargo: 'Abogada de contratación', dependenciaNombre: 'Vicerrectoría de Investigaciones' }),
      abogado(2, 'Luis', 'Ruiz', { tipoVinculacion: 'CONTRATISTA', activo: false }),
    ]);
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AbogadosListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra nombre, documento, cuenta, vinculación y dependencia', async () => {
    await iniciar('ADMIN');
    expect(filas()[0]).toContain('Ana Pérez');
    expect(filas()[0]).toContain('ana@unicauca.edu.co');
    expect(filas()[0]).toContain('De planta');
    expect(filas()[0]).toContain('Vicerrectoría de Investigaciones');
    expect(elemento.textContent).toContain('Nuevo abogado');
  });

  it('filtra por vinculación', async () => {
    await iniciar('ADMIN');
    const select = elemento.querySelector<HTMLSelectElement>('#vinculacion-abogado')!;
    select.value = 'CONTRATISTA';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(filas().length).toBe(1);
    expect(filas()[0]).toContain('Luis Ruiz');
  });

  it('el vicerrector solo consulta', async () => {
    await iniciar('VICERRECTOR');
    expect(elemento.textContent).not.toContain('Nuevo abogado');
    expect(elemento.querySelector('[role="switch"]')).toBeNull();
    expect(elemento.querySelector('tbody a')!.getAttribute('aria-label')).toBe('Ver a Ana Pérez');
  });
});
