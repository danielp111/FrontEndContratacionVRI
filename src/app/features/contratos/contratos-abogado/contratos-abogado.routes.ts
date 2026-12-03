import { Routes } from '@angular/router';

import { cambiosSinGuardarGuard } from '../guardias/cambios-sin-guardar.guard';
import { ContratoExpedienteComponent } from '../paginas/contrato-expediente/contrato-expediente.component';
import { ContratosListadoComponent } from '../paginas/contratos-listado/contratos-listado.component';
import { ContratoNuevoComponent } from './paginas/contrato-nuevo/contrato-nuevo.component';

const sufijo = ' · Contratación VRI';

/**
 * Contratos del abogado: los suyos (el backend filtra por responsable), nuevo contrato a su nombre
 * (asigna el número) y el expediente, con el cierre, la anulación y las observaciones en solo lectura.
 */
export const RUTAS_CONTRATOS_ABOGADO: Routes = [
  { path: '', title: 'Mis contratos' + sufijo, component: ContratosListadoComponent },
  { path: 'nuevo', title: 'Nuevo contrato' + sufijo, component: ContratoNuevoComponent },
  {
    path: ':id',
    title: 'Contrato' + sufijo,
    component: ContratoExpedienteComponent,
    canDeactivate: [cambiosSinGuardarGuard],
  },
];
