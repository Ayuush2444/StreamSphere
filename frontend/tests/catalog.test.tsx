import { afterEach,describe,expect,it } from 'vitest';
import { cleanup,render,screen } from '@testing-library/react';
import { Cards } from '../components/application';
import type { Title } from '../components/client';

afterEach(cleanup);
describe('catalog cards',()=>{
  it('offers a descriptive link and watch position',()=>{
    const title:Title={id:'beyond-the-rift',title:'Beyond the Rift',genre:'Sci-Fi',kind:'Movie',year:2026,
      description:'Synthetic demo',art:'rift',premium:true,published:true,duration:12,seconds:4};
    render(<Cards titles={[title]}/>);
    expect(screen.getByRole('link',{name:/Beyond the Rift/}).getAttribute('href')).toBe('/title/beyond-the-rift');
    expect(screen.getByRole('progressbar',{name:'Watch progress'}).getAttribute('value')).toBe('4');
  });
  it('shows a useful empty state',()=>{
    render(<Cards titles={[]}/>);
    expect(screen.getByText('No titles to show here yet.')).toBeTruthy();
  });
});
