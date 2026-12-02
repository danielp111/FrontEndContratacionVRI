import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { abogado } from '../datos-prueba';
import { MisDatosComponent } from './mis-datos.component';

describe('MisDatosComponent', () => {
  const url = `${environment.apiUrl}/abogados`;
  let fixture: ComponentFixture<MisDatosComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const campo = (id: string) => elemento.querySelector<HTMLInputElement>(`#${id}`)!;

  async function iniciar(abogadoId: number | null): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({
      id: 9,
      nombre: 'Ana',
      correo: 'ana@unicauca.edu.co',
      rol: 'ABOGADO',
      fotoUrl: null,
      abogadoId,
    });
    fixture = TestBed.createComponent(MisDatosComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MisDatosComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra la ficha de solo lectura y actualiza solo los datos de contacto', async () => {
    await iniciar(5);
    http.expectOne(`${url}/5`).flush(
      abogado(5, 'Ana', 'Pérez', { cargo: 'Abogada', fechaIngreso: '2024-02-01', telefono: '3001234567' }),
    );
    await fixture.whenStable();
    const ficha = elemento.querySelector('.ficha')!.textContent!.replace(/\s+/g, ' ');
    expect(ficha).toContain('Ana Pérez');
    expect(ficha).toContain('01/02/2024');
    expect(campo('mis-datos-telefono').value).toBe('3001234567');
    // Sin cambios no hay nada que guardar.
    expect(elemento.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);

    campo('mis-datos-tarjeta').value = 'TP 12345';
    campo('mis-datos-tarjeta').dispatchEvent(new Event('input'));
    await fixture.whenStable();
    elemento.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    const peticion = http.expectOne(`${url}/yo`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ correoInstitucional: null, telefono: '3001234567', tarjetaProfesional: 'TP 12345' });
    peticion.flush(abogado(5, 'Ana', 'Pérez', { telefono: '3001234567', tarjetaProfesional: 'TP 12345' }));
    await fixture.whenStable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Datos actualizados');
  });

  it('valida el correo institucional antes de enviar', async () => {
    await iniciar(5);
    http.expectOne(`${url}/5`).flush(abogado(5, 'Ana', 'Pérez'));
    await fixture.whenStable();
    campo('mis-datos-correo').value = 'ana@gmail.com';
    campo('mis-datos-correo').dispatchEvent(new Event('input'));
    elemento.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(elemento.querySelector('#mis-datos-correo-error')!.textContent).toContain('@unicauca.edu.co');
    http.expectNone(`${url}/yo`);
  });

  it('si la cuenta aún no tiene datos de abogado, lo explica', async () => {
    await iniciar(null);
    expect(elemento.textContent).toContain('Su cuenta aún no tiene datos de abogado');
  });
});
