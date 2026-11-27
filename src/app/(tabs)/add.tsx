import { Redirect } from 'expo-router';

/** Placeholder route for the centre "+" tab button (it navigates to /transaction/new instead). */
export default function AddPlaceholder() {
  return <Redirect href="/transaction/new" />;
}
