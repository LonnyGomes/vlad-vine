import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Stats } from './stats';

describe('Stats', () => {
  let component: Stats;
  let fixture: ComponentFixture<Stats>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Stats]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Stats);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should say how many photos the altitude chart leaves out', () => {
    expect(component.withoutAltitude()).toBeGreaterThan(0);
    expect(fixture.nativeElement.textContent).toContain(
      `${component.withoutAltitude()} photos have no altitude on file`,
    );
  });
});
