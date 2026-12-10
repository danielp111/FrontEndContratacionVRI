import { ComponentFixture, TestBed } from '@angular/core/testing';

import { numeroPrincipal } from '../../modelos/contrato';
import { NumeroContratoComponent } from './numero-contrato.component';

describe('NumeroContratoComponent', () => {
  let fixture: ComponentFixture<NumeroContratoComponent>;

  async function montar(numero: string, numeroHeredado?: string | null): Promise<string[]> {
    fixture = TestBed.createComponent(NumeroContratoComponent);
    fixture.componentRef.setInput('numero', numero);
    if (numeroHeredado !== undefined) {
      fixture.componentRef.setInput('numeroHeredado', numeroHeredado);
    }
    await fixture.whenStable();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('span')].map((s) => s.textContent!.trim());
  }

  it('sin número heredado muestra solo el número del sistema', async () => {
    expect(await montar('6.1-17.13/023', null)).toEqual(['6.1-17.13/023']);
    // Respuestas de antes del campo: no lo traen.
    expect(await montar('6.1-17.13/023')).toEqual(['6.1-17.13/023']);
    expect(fixture.nativeElement.querySelector('.numero-contrato--heredado')).toBeNull();
  });

  it('con número heredado lo muestra como principal y debajo «Número anterior al sistema»', async () => {
    expect(await montar('11 de 2015', '11 de 2015')).toEqual(['11 de 2015', 'Número anterior al sistema']);
    // Un número largo se parte en lugar de desbordar la columna.
    expect(fixture.nativeElement.querySelector('.numero-contrato--heredado')).not.toBeNull();
  });

  it('el número principal es el heredado si lo hay', () => {
    expect(numeroPrincipal({ numero: '6.1-17.13/023' })).toBe('6.1-17.13/023');
    expect(numeroPrincipal({ numero: '6.1-17.13/023', numeroHeredado: null })).toBe('6.1-17.13/023');
    expect(numeroPrincipal({ numero: '6-81.2/004', numeroHeredado: '6-81.2/004' })).toBe('6-81.2/004');
  });
});
