export function createEmptyPlayerProfile(userId) {
  return {
    id: userId ?? '',
    profileSetup: true,
    name: '',
    country: '',
    countryCode: '',
    city: '',
    playingStatus: '',
    birthDate: '',
    gender: '',
    bio: '',
    image: '',
    imagePosition: 'center',
    heroImage: '',
    coverImage: '',
    socialLinks: { website: '', instagram: '', facebook: '', youtube: '' },
  };
}
