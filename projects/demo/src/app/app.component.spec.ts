import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SubscribersManagementService } from 'tensorflow-web-gesture';
import { ButtonsViewComponent } from './components/buttons-view/buttons-view.component';
import { routes } from './app.routes';

describe('ButtonsViewComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes)],
    });
  });

  it('navigates across the 12 invented tiles with keyboard and swipe gestures', () => {
    const manager = TestBed.inject(SubscribersManagementService);
    const fixture = TestBed.createComponent(ButtonsViewComponent);
    const cmp = fixture.componentInstance;
    fixture.detectChanges();

    expect(cmp.applications.length).toBe(12);
    expect(cmp.focusedIndex()).toBe(0);

    cmp.onKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(cmp.focusedIndex()).toBe(1);

    manager.swipe$.next('right');
    expect(cmp.focusedIndex()).toBe(2);

    manager.swipe$.next('left');
    expect(cmp.focusedIndex()).toBe(1);

    fixture.destroy();
  });
});
