import type { Metadata } from 'next';
import './style.css';

export const metadata: Metadata = {
  title:'StreamSphere | Stories worth watching',
  description:'Discover original demo films and series, and keep your next watch in one place.',
};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
