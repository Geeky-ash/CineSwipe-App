import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { countries, readSetting, remember } from '../lib/discovery';
import { Preferences } from './Publishing';

export default function SettingsModal({ onClose, signOut, session, initial }) {
  const [view, setView] = useState(initial); // 'main' or 'edit'
  const [profileImage, setProfileImage] = useState(session?.user?.user_metadata?.avatar_url || null);
  const modal = useRef(null);
  useEffect(() => {
    const el = modal.current;
    el.showModal();
    return () => el.close();
  },[]);
  const fileInputRef = useRef(null);

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
        alert('Choose a PNG, JPG or WebP photo up to 5 MB.');
        return;
      }
      try {
        const image = await createImageBitmap(file);
        const size = Math.min(image.width, image.height);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 96;
        canvas.getContext('2d').drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,96,96);
        image.close();
        const avatar = canvas.toDataURL('image/jpeg',0.66);
        const {error} = await supabase.auth.updateUser({data:{avatar_url:avatar}});
        if (error) throw error;
        setProfileImage(avatar);
      } catch {
        alert('Unable to update avatar. Try a different photo.');
      }
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };
  const metadata = session.user.user_metadata ?? {};
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    username: metadata.username ?? '',
    firstName: metadata.firstName ?? metadata.full_name?.split(' ')[0] ?? '',
    lastName: metadata.lastName ?? metadata.full_name?.split(' ').slice(1).join(' ') ?? '',
    dob: metadata.dob ?? '',
    bio: metadata.bio ?? '',
  });

  async function saveProfile() {
    setSavingProfile(true);
    try {
      const fullName = [profileForm.firstName.trim(), profileForm.lastName.trim()].filter(Boolean).join(' ');
      const { error } = await supabase.auth.updateUser({
        data: { ...profileForm, full_name: fullName },
      });
      if (error) throw error;
      setView('main');
    } catch {
      alert('Could not save your profile. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  }

  return (
    <dialog ref={modal} aria-label="Profile settings" onCancel={onClose}
      className="m-auto w-full max-w-lg bg-transparent text-white backdrop:bg-black/80 p-3"
      onClick={e=>{if(e.target===e.currentTarget) onClose();}}>
      <motion.div
        initial={{ y: 40, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 20, opacity: 0, scale: 0.95 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        onClick={(e) => e.stopPropagation()}
        className={`mx-auto w-full ${view === 'edit' ? 'max-w-lg' : 'max-w-sm'} bg-surface-container-lowest glass-panel ghost-border rounded-3xl max-h-[90dvh] overflow-y-auto relative shadow-2xl transition-all duration-300`}
      >
        {view === 'main' ? (
          <>
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-surface-container/30">
              <h2 className="font-headline text-lg font-bold flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">settings</span>
                Settings
              </h2>
              <button aria-label="Close settings" onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Edit Profile Link */}
              <button type="button"
                onClick={() => setView('edit')}
                className="flex justify-between items-center gap-4 cursor-pointer hover:bg-white/5 p-3 -mx-3 rounded-xl transition-colors group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-black transition-colors">
                    <span className="material-symbols-outlined">edit</span>
                  </div>
                  <div>
                    <p className="font-bold text-on-surface text-sm">Edit Profile</p>
                    <p className="text-xs text-on-surface-variant font-body mt-1">Change your name, username, and bio.</p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">chevron_right</span>
              </button>

              <hr className="border-white/5 my-2" />

              <label className="block text-sm font-bold">Streaming country
                <select className="cine-input" defaultValue={readSetting('cine.region','IN')} onChange={e=>remember('cine.region',e.target.value)}>
                  {Object.entries(countries).map(([id,name])=><option value={id} key={id}>{name}</option>)}
                </select>
              </label>
              <Preferences />
              <p className="text-xs text-on-surface-variant">These preferences apply on this device. Manage public picks in Sharing.</p>
              {/* Action Area */}
              <button
                 onClick={signOut}
                 className="w-full py-3.5 rounded-xl bg-error/10 text-error hover:bg-error/20 transition-colors font-bold flex items-center justify-center gap-2 border border-error/20"
              >
                 <span className="material-symbols-outlined text-[18px]">logout</span>
                 Log Out of Account
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="p-6 border-b border-white/5 flex justify-between items-center bg-surface-container/30">
              <div className="flex items-center gap-3">
                <button onClick={() => setView('main')} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors">
                  <span className="material-symbols-outlined text-[20px]">arrow_back</span>
                </button>
                <h2 className="font-headline text-lg font-bold">Edit Profile</h2>
              </div>
              <button aria-label="Close settings" onClick={onClose} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
              {/* Profile Photo */}
              <div className="flex items-center gap-5 mb-8">
                <div
                  onClick={handleUploadClick}
                  className="w-16 h-16 rounded-full bg-surface-container-high border border-white/10 flex items-center justify-center shadow-lg overflow-hidden relative group cursor-pointer"
                >
                  {profileImage ? (
                    <img src={profileImage} alt="Profile" className="w-full h-full object-cover group-hover:opacity-70 transition-opacity" />
                  ) : (
                    <span className="font-headline text-xl font-bold">
                      {profileForm.firstName ? profileForm.firstName.slice(0, 2).toUpperCase() : (session?.user?.user_metadata?.full_name?.slice(0, 2).toUpperCase() || 'CS')}
                    </span>
                  )}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="material-symbols-outlined text-white text-[20px]">upload</span>
                  </div>
                </div>
                <div>
                  <p className="font-bold text-sm text-on-surface">Profile photo</p>
                  <button onClick={handleUploadClick} className="text-xs text-primary mt-1 hover:underline font-medium">Upload and save photo</button>
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} />
                </div>
              </div>

              <div className="space-y-5">
                {/* Username */}
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant mb-1.5 ml-1">Username</label>
                  <input
                    type="text"
                    value={profileForm.username}
                    onChange={(e) => setProfileForm({...profileForm, username: e.target.value})}
                    className="w-full bg-surface-container/40 border border-white/5 rounded-xl px-4 py-3 text-sm text-on-surface focus:outline-none focus:border-primary/50 focus:bg-surface-container focus:ring-1 focus:ring-primary/50 transition-all font-body"
                    placeholder="Username"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* First Name */}
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1.5 ml-1">First name</label>
                    <input
                      type="text"
                      value={profileForm.firstName}
                      onChange={(e) => setProfileForm({...profileForm, firstName: e.target.value})}
                      className="w-full bg-surface-container/40 border border-white/5 rounded-xl px-4 py-3 text-sm text-on-surface focus:outline-none focus:border-primary/50 focus:bg-surface-container focus:ring-1 focus:ring-primary/50 transition-all font-body"
                      placeholder="First name"
                    />
                  </div>

                  {/* Last Name */}
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant mb-1.5 ml-1">Last name</label>
                    <input
                      type="text"
                      value={profileForm.lastName}
                      onChange={(e) => setProfileForm({...profileForm, lastName: e.target.value})}
                      className="w-full bg-surface-container/40 border border-white/5 rounded-xl px-4 py-3 text-sm text-on-surface focus:outline-none focus:border-primary/50 focus:bg-surface-container focus:ring-1 focus:ring-primary/50 transition-all font-body"
                      placeholder="Last name"
                    />
                  </div>
                </div>

                {/* Date of Birth */}
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant mb-1.5 ml-1">Date of birth</label>
                  <input
                    type="text"
                    value={profileForm.dob}
                    onChange={(e) => setProfileForm({...profileForm, dob: e.target.value})}
                    className="w-full bg-surface-container/40 border border-white/5 rounded-xl px-4 py-3 text-sm text-on-surface focus:outline-none focus:border-primary/50 focus:bg-surface-container focus:ring-1 focus:ring-primary/50 transition-all font-body"
                    placeholder="DD/MM/YYYY"
                  />
                  <p className="text-[10px] text-on-surface-variant mt-1.5 ml-1">This won't be shown publicly. Enter in DD/MM/YYYY format.</p>
                </div>

                {/* Bio */}
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant mb-1.5 ml-1">Bio</label>
                  <textarea
                    value={profileForm.bio}
                    onChange={(e) => setProfileForm({...profileForm, bio: e.target.value})}
                    className="w-full bg-surface-container/40 border border-white/5 rounded-xl px-4 py-3 text-sm text-on-surface focus:outline-none focus:border-primary/50 focus:bg-surface-container focus:ring-1 focus:ring-primary/50 transition-all min-h-[100px] resize-none font-body"
                    placeholder="Tell us about yourself"
                  ></textarea>
                  <p className="text-[10px] text-on-surface-variant mt-1.5 ml-1">Shown in your private library. Manage your public bio in Sharing.</p>
                </div>
              </div>

              <button
                onClick={saveProfile}
                disabled={savingProfile}
                className="w-full mt-6 py-3.5 rounded-xl neon-btn font-bold text-sm shadow-[0_0_20px_rgba(255,138,169,0.3)] transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                {savingProfile ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </>
        )}
      </motion.div>
    </dialog>
  );
}
