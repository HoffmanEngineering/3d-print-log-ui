import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import type { MockedObject } from 'vitest';

import { LoggingService } from '../../core/services/logging.service';
import { YearRecapService } from '../../core/services/year-recap.service';
import { PrintGoal, PrintGoalMetric } from '../../core/types/year-recap';
import { fullStats, recap } from '../testing/recap-fixtures';
import { GoalFormComponent, prefill } from './goal-form.component';

describe('GoalFormComponent', () => {
  let fixture: ComponentFixture<GoalFormComponent>;
  let service: MockedObject<YearRecapService>;
  let logging: MockedObject<LoggingService>;

  async function create(existing: PrintGoal[] = [], value = recap()) {
    service = {
      goals: vi.fn().mockReturnValue(of(existing)),
      saveGoal: vi
        .fn()
        .mockImplementation((_y, metric, target) =>
          of({ metric, target, current: 0 })
        ),
      deleteGoal: vi.fn().mockReturnValue(of(undefined)),
    } as unknown as MockedObject<YearRecapService>;
    logging = { logEvent: vi.fn() } as unknown as MockedObject<LoggingService>;
    TestBed.configureTestingModule({
      imports: [GoalFormComponent],
      providers: [
        { provide: YearRecapService, useValue: service },
        { provide: LoggingService, useValue: logging },
      ],
    });
    fixture = TestBed.createComponent(GoalFormComponent);
    fixture.componentRef.setInput('recap', value);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const el = () => fixture.nativeElement as HTMLElement;
  const field = (name: string) =>
    el().querySelector(`input[formControlName="${name}"]`) as HTMLInputElement;
  const type = (name: string, value: string) => {
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const saveButton = () =>
    el().querySelector('[data-cy="recap-goals-save"]') as HTMLButtonElement;

  it('prefills this year plus 10%, rounded up, success rate capped at 100', () => {
    expect(prefill(fullStats({ printCount: 142 })).prints).toBe(157);
    expect(prefill(fullStats({ printHours: 610.4 })).hours).toBe(672);
    expect(prefill(fullStats({ successRate: 98.5 })).successRate).toBe(100);
    expect(prefill(fullStats({ successRate: 80 })).successRate).toBe(88);
    expect(prefill(fullStats({ successRate: null })).successRate).toBeNull();
  });

  it('shows the prefilled values for next year', async () => {
    await create();
    expect(service.goals).toHaveBeenCalledWith(2027);
    expect(field('prints').value).toBe('157');
    expect(field('hours').value).toBe('672');
    expect(field('successRate').value).toBe('100');
    expect(el().textContent).toContain('2027');
  });

  it('uses goals already saved for next year instead', async () => {
    await create([{ metric: PrintGoalMetric.Prints, target: 300, current: 0 }]);
    expect(field('prints').value).toBe('300');
  });

  it('rounds a saved goal with a fraction to a whole number', async () => {
    await create([
      { metric: PrintGoalMetric.Hours, target: 250.6, current: 0 },
      { metric: PrintGoalMetric.SuccessRate, target: 0.4, current: 0 },
    ]);
    expect(field('hours').value).toBe('251');
    expect(field('successRate').value).toBe('1');
    expect(saveButton().disabled).toBe(false);
  });

  it('validates as the API does', async () => {
    await create();
    type('prints', '0');
    expect(saveButton().disabled).toBe(true);
    type('prints', '100001');
    expect(saveButton().disabled).toBe(true);
    type('prints', '100000');
    expect(saveButton().disabled).toBe(false);
    type('successRate', '101');
    expect(saveButton().disabled).toBe(true);
    type('successRate', '1');
    expect(saveButton().disabled).toBe(false);
    type('hours', '0.5');
    expect(saveButton().disabled).toBe(true);
  });

  it('saves each filled metric for next year and logs it', async () => {
    await create();
    saveButton().click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(service.saveGoal).toHaveBeenCalledWith(
      2027,
      PrintGoalMetric.Prints,
      157
    );
    expect(service.saveGoal).toHaveBeenCalledWith(
      2027,
      PrintGoalMetric.Hours,
      672
    );
    expect(service.saveGoal).toHaveBeenCalledWith(
      2027,
      PrintGoalMetric.SuccessRate,
      100
    );
    expect(logging.logEvent).toHaveBeenCalledWith('YearRecapGoal_Saved', {
      year: 2027,
      count: 3,
    });
    expect(el().querySelector('[role="status"]')?.textContent).toContain(
      'Saved'
    );
  });

  it('a cleared field deletes a goal that was saved before', async () => {
    await create([{ metric: PrintGoalMetric.Hours, target: 500, current: 0 }]);
    type('hours', '');
    saveButton().click();
    await fixture.whenStable();
    expect(service.deleteGoal).toHaveBeenCalledWith(
      2027,
      PrintGoalMetric.Hours
    );
    expect(service.saveGoal).not.toHaveBeenCalledWith(
      2027,
      PrintGoalMetric.Hours,
      expect.anything()
    );
  });
});
