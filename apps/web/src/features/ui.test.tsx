import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useReducer } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { journeySchema, type DilemmaDetail } from '@rizal/contracts';
import { validPath } from './dilemmas/DilemmasPage';
import { indexJourney, initialJourneyState, journeyReducer, filterEvents } from './journey/state/journey';
import { Timeline } from './journey/timeline/Timeline';

const journey = journeySchema.parse(JSON.parse(readFileSync(resolve(import.meta.dirname, '../../public/content/v1/journey.json'), 'utf8')).data);
const idx = indexJourney(journey);

function TimelineHarness() {
  const reducer = journeyReducer(idx);
  const [state, dispatch] = useReducer(reducer, reducer(initialJourneyState, { type: 'hydrate', params: { event: null, period: null, region: null, view: null } }));
  return (
    <>
      <p data-testid="selected">{state.selectedEventId}</p>
      <p data-testid="status">{state.status}</p>
      <Timeline events={filterEvents(idx, state.period, state.region)} periods={journey.periods} state={state} dispatch={dispatch} reducedMotion />
    </>
  );
}

describe('Timeline', () => {
  it('renders every milestone as a labelled button and selects on click', async () => {
    render(<TimelineHarness />);
    const milestones = screen.getByRole('list', { name: 'Milestones' });
    expect(milestones.querySelectorAll('button')).toHaveLength(journey.events.length);
    await userEvent.click(screen.getByRole('button', { name: /More than a month in Japan/ }));
    expect(screen.getByTestId('selected')).toHaveTextContent('japan-1888');
    expect(screen.getByRole('button', { name: /More than a month in Japan/ })).toHaveAttribute('aria-current', 'true');
  });

  it('previous/next are disabled at the ends with the range exposed as text', async () => {
    render(<TimelineHarness />);
    expect(screen.getByRole('button', { name: 'Previous event' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next event' }));
    expect(screen.getByTestId('selected')).toHaveTextContent('studies-begin-in-manila');
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', expect.stringMatching(/^Event 2 of 40: Begins studies in Manila/));
  });

  it('play never starts by itself and toggles to pause on request', async () => {
    render(<TimelineHarness />);
    expect(screen.getByTestId('status')).toHaveTextContent('idle');
    await userEvent.click(screen.getByRole('button', { name: 'Play guided journey' }));
    expect(screen.getByTestId('status')).toHaveTextContent('playing');
    await userEvent.click(screen.getByRole('button', { name: 'Pause guided journey' }));
    expect(screen.getByTestId('status')).toHaveTextContent('paused');
  });
});

describe('dilemma saved paths', () => {
  const d = {
    startNodeId: 'a',
    choices: [
      { id: 'x', fromNodeId: 'a', toNodeId: 'b', label: '', consequence: '' },
      { id: 'y', fromNodeId: 'b', toNodeId: 'c', label: '', consequence: '' },
    ],
  } as unknown as DilemmaDetail;
  it('keeps a valid path and resets an invalid or tampered one', () => {
    expect(validPath(d, ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
    expect(validPath(d, ['a', 'c'])).toEqual(['a']);
    expect(validPath(d, ['z'])).toEqual(['a']);
    expect(validPath(d, undefined)).toEqual(['a']);
  });
});
