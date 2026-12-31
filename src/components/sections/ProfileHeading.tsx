import { ProfileActions, type Actions } from '@/components/sections/profile';
import ProfilePhoto from '@/components/site/ProfilePhoto';

export type Profile = {
  /** Empty when hidden. */
  name: string;
  title: string;
  headline: string;
  /** Always something to call them by. */
  label: string;
  /** Photo URL, or null to show initials. Undefined hides it. */
  photo: string | null | undefined;
  actions: Actions;
};

/** Who this is, in the middle under a band of the theme's colours. */
export default function ProfileHeading({
  profile: { name, title, headline, label, photo, actions },
  large = false,
}: {
  profile: Profile;
  large?: boolean;
}) {
  const main = name || title;
  const size = large ? 'h-36 w-36 sm:h-44 sm:w-44' : 'h-32 w-32';
  return (
    <>
      <div
        aria-hidden="true"
        className={`bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 ${large ? 'h-52 md:h-64' : 'h-40 xl:h-28'}`}
      />
      <div className={`flex flex-col items-center px-6 pb-8 text-center ${large ? '' : 'xl:pb-6'}`}>
        {photo !== undefined && (
          <div className={large ? '-mt-[4.5rem] sm:-mt-[5.5rem]' : '-mt-16'}>
            <ProfilePhoto src={photo} name={label} className={size} />
          </div>
        )}
        {main ? (
          <h1
            className={`mt-5 max-w-full break-words font-extrabold leading-tight text-white ${
              large ? 'text-4xl md:text-5xl' : 'text-3xl xl:text-2xl'
            }`}
          >
            {main}
          </h1>
        ) : (
          <h1 className="sr-only">{label}</h1>
        )}
        {name && title && (
          <p
            className={`mt-2 max-w-3xl break-words font-semibold text-amber-300 ${large ? 'text-lg md:text-2xl' : 'text-lg xl:text-base'}`}
          >
            {title}
          </p>
        )}
        {headline && (
          <p
            className={`mt-3 max-w-2xl break-words text-slate-300 ${large ? 'text-base md:text-lg' : 'xl:text-sm'}`}
          >
            {headline}
          </p>
        )}
        <ProfileActions {...actions} beside={!large} className="mt-6 justify-center xl:mt-5" />
      </div>
    </>
  );
}
