import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localeEsCo from '@angular/common/locales/es-CO';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { autenticacionInterceptor } from '@core/interceptores/autenticacion.interceptor';
import { contratoSuspendidoInterceptor } from '@core/interceptores/contrato-suspendido.interceptor';

import { routes } from './app.routes';

// Fechas dd/mm/aaaa y montos con punto de miles ($3.664.671.516).
registerLocaleData(localeEsCo);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([autenticacionInterceptor, contratoSuspendidoInterceptor])),
    { provide: LOCALE_ID, useValue: 'es-CO' },
  ],
};
