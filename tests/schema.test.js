import { describe, it, expect } from 'vitest';
import { toProfileUpdate, STEPS, stepUpdate } from '@/lib/intake';

// Columns of public.profiles in Supabase project "PX 2.0" (checked 2026-12-15).
// If a column is added or removed in Supabase, update this list.
const PROFILE_COLUMNS = new Set('id,first_name,last_name,age,height,weight,grad_year,arm,position,level,velocity,pulldown,innings,shutdown,long_toss_dist,velo_prog,weight_age,squat,bench,deadlift,pullups,arm_health,injury_history,other_limitations,equipment,days_per_week,available_days,goal,game_date,games_per_week,notes,created_at,updated_at,program,program_ready,phase,week_in_phase,current_slot_number,last_deload_at,soreness_streak,subscription_status,beta_expires_at,season_status,season_end,adult_confirmed,healthy_confirmed,long_toss_max_ft,long_toss_max_recency,top_velocity_mph,intake_step,prev_days_per_week,days_change_slot,hybrid_graduated,prev_available_days,mound_distance_ft,birthday,parent_name,parent_email,parent_status,health_pain,health_doctor_no,doctor_cleared,agreed_at,signed_name,plan_start_date,phase_start_slot'.split(','));

const full = {
  firstName: 'Jake', lastName: 'Smith', birthMonth: '3', birthDay: '14', birthYear: '2001',
  arm: 'Right', position: 'Pitcher', level: 'High school',
  seasonStatus: 'shut_down', shutdown: '2 weeks', seasonEnd: '', gamesPerWeek: '', gameDate: '2027-03-14', noSeason: false,
  velocity: '87 mph', pulldown: '90 mph', longTossMax: '220', longTossRecency: 'Last 4 weeks',
  daysPerWeek: '4 days', goal: 'Velocity development — add mph', equipment: ['Radar gun'],
  veloProg: 'No — this is my first', weightAge: '1–2 years', notes: 'hi',
};

describe('intake only writes real profile columns', () => {
  it('every key in the update exists in the database table', () => {
    for (const f of [full, { ...full, seasonStatus: 'in_season', seasonEnd: '6–8 weeks', gamesPerWeek: '2 games/week' }]) {
      for (const k of Object.keys(toProfileUpdate(f))) expect(PROFILE_COLUMNS.has(k), `profiles has no column "${k}"`).toBe(true);
    }
  });
});

describe('stepped intake writes only real columns', () => {
  it('every step update uses real profile columns, and the steps together cover every column the form writes', () => {
    const written = new Set();
    for (const st of STEPS) {
      for (const k of Object.keys(stepUpdate(st.n, full))) {
        expect(PROFILE_COLUMNS.has(k), `profiles has no column "${k}"`).toBe(true);
        written.add(k);
      }
    }
    for (const k of Object.keys(toProfileUpdate(full))) expect(written.has(k), `no step saves "${k}"`).toBe(true);
  });
});
