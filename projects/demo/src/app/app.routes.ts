import { Routes } from '@angular/router';
import { ButtonsViewComponent } from './components/buttons-view/buttons-view.component';
import { LoadingAppViewComponent } from './components/loading-app-view/loading-app-view.component';
import { WelcomeViewComponent } from './components/welcome-view/welcome-view.component';

export const routes: Routes = [
  { path: '', component: WelcomeViewComponent },
  { path: 'buttons', component: ButtonsViewComponent },
  { path: 'app/:appName', component: LoadingAppViewComponent },
  { path: '**', redirectTo: '' },
];
