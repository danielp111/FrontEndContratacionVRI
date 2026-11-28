import { Component } from '@angular/core';

import { ENLACES_INSTITUCIONALES } from '@core/configuracion/aplicacion';

interface Politica {
  titulo: string;
  descripcion: string;
  icono: string;
  url: string | null;
}

@Component({
  selector: 'app-configuracion-pagina',
  templateUrl: './configuracion-pagina.component.html',
})
export class ConfiguracionPaginaComponent {
  protected readonly politicas: readonly Politica[] = [
    {
      titulo: 'Política de Protección de Datos Personales',
      descripcion: 'Cómo la Universidad del Cauca recoge, usa y protege los datos de contratistas y usuarios.',
      icono: 'privacy_tip',
      url: ENLACES_INSTITUCIONALES.politicaProteccionDatos,
    },
    {
      titulo: 'Política de Seguridad de la Información',
      descripcion: 'Reglas para proteger la información del sistema y el acceso con su cuenta institucional.',
      icono: 'lock',
      url: ENLACES_INSTITUCIONALES.politicaSeguridadInformacion,
    },
  ];
}
