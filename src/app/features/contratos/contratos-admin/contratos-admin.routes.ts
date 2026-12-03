import { Routes } from '@angular/router';

import { cambiosSinGuardarGuard } from '../guardias/cambios-sin-guardar.guard';
import { ContratoExpedienteComponent } from '../paginas/contrato-expediente/contrato-expediente.component';
import { ContratosListadoComponent } from '../paginas/contratos-listado/contratos-listado.component';

const sufijo = ' · Contratación VRI';

/**
 * Contratos del administrador: listado de todos y expediente completo (cierre, anulación y
 * observaciones). No crea contratos: el número lo pide el abogado responsable.
 */
export const RUTAS_CONTRATOS_ADMIN: Routes = [
  { path: '', component: ContratosListadoComponent },
  {
    path: ':id',
    title: 'Contrato' + sufijo,
    component: ContratoExpedienteComponent,
    canDeactivate: [cambiosSinGuardarGuard],
  },
];
