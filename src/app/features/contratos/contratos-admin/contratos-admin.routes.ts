import { Routes } from '@angular/router';

import { cambiosSinGuardarGuard } from './guardias/cambios-sin-guardar.guard';
import { ContratoExpedienteComponent } from './paginas/contrato-expediente/contrato-expediente.component';
import { ContratoNuevoComponent } from './paginas/contrato-nuevo/contrato-nuevo.component';
import { ContratosListadoComponent } from './paginas/contratos-listado/contratos-listado.component';

const sufijo = ' · Contratación VRI';

/** Contratos del administrador: listado, nuevo contrato (asigna el número) y expediente completo. */
export const RUTAS_CONTRATOS_ADMIN: Routes = [
  { path: '', component: ContratosListadoComponent },
  { path: 'nuevo', title: 'Nuevo contrato' + sufijo, component: ContratoNuevoComponent },
  {
    path: ':id',
    title: 'Contrato' + sufijo,
    component: ContratoExpedienteComponent,
    canDeactivate: [cambiosSinGuardarGuard],
  },
];
