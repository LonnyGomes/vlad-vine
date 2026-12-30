import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Pager } from './pager';

describe('Pager', () => {
  let fixture: ComponentFixture<Pager>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Pager);
    fixture.componentRef.setInput('total', 118);
  });

  it('should show the position', () => {
    fixture.componentRef.setInput('index', 2);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Photo 3 of 118');
  });

  it('should show the total before anything is selected', () => {
    fixture.componentRef.setInput('index', -1);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('118 photos');
  });
});
