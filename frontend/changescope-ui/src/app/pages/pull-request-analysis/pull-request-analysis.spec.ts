import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PullRequestAnalysis } from './pull-request-analysis';

describe('PullRequestAnalysis', () => {
  let component: PullRequestAnalysis;
  let fixture: ComponentFixture<PullRequestAnalysis>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PullRequestAnalysis],
    }).compileComponents();

    fixture = TestBed.createComponent(PullRequestAnalysis);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
