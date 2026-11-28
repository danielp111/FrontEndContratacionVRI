import { Component } from '@angular/core';

import {
  ENLACES_INSTITUCIONALES,
  NOMBRE_SISTEMA,
  VERSION_APLICACION,
} from '@core/configuracion/aplicacion';

@Component({
  selector: 'footer[appFooter]',
  templateUrl: './footer.component.html',
  host: { class: 'vri-footer' },
})
export class FooterComponent {
  protected readonly anio = new Date().getFullYear();
  protected readonly nombreSistema = NOMBRE_SISTEMA;
  protected readonly version = VERSION_APLICACION;
  protected readonly soporte = ENLACES_INSTITUCIONALES.soporteTecnico;
}
