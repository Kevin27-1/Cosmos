import React, { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { auth } from './firebase.js';
import BounceCards from './BounceCards.jsx';
import Dock from './Dock.jsx';
import CircularGallery from './CircularGallery.jsx';
import { RecaptchaVerifier, signInWithPhoneNumber } from 'firebase/auth';
import { 
  Calendar, 
  Clock, 
  CheckCircle, 
  User, 
  Phone, 
  MapPin, 
  ChevronRight, 
  ArrowLeft, 
  Loader2, 
  AlertTriangle, 
  Sparkles,
  History,
  Trash2,
  Settings,
  HelpCircle,
  XCircle,
  Share2,
  Star,
  MessageSquare,
  Lock,
  Mail,
  X,
  ChevronLeft,
  Dumbbell,
  Coffee,
  Trophy,
  Building,
  ShieldCheck,
  CheckCircle2,
  Zap,
  Award,
  Info,
  Users
} from 'lucide-react';

// Format date to local YYYY-MM-DD string
const toLocalDateString = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// Format time from 24h (HH:MM or HH:MM:SS) to 12h (hh:mm AM/PM)
const formatTime12h = (timeStr) => {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  const hour = parseInt(parts[0], 10);
  const min = parts[1] || '00';
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  const hourFormatted = String(hour12).padStart(2, '0');
  return `${hourFormatted}:${min} ${ampm}`;
};

// Format date from YYYY-MM-DD to a user-friendly short string (e.g. "Mon, Jul 17")
const formatDateDisplayShort = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const d = new Date(year, month, day);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    weekday: 'short'
  });
};

// Format date from YYYY-MM-DD to a user-friendly long string (e.g. "Monday, July 17, 2026")
const formatDateDisplayLong = (dateStr) => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const d = new Date(year, month, day);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

export default function App() {
  const isAdminPath = window.location.pathname === '/admin';
  if (isAdminPath) {
    return <AdminApp />;
  }

  const [currentTab, setCurrentTab] = useState('home'); // 'home', 'facilities', 'book', 'passes', 'profile'
  const [profileSub, setProfileSub] = useState(null); // null, 'edit', 'faq', 'settings', 'help', 'cancel-board', 'invite', 'rate'
  const [publicSettings, setPublicSettings] = useState({
    turf_name: 'Cosmos Sports City',
    sport_types_offered: ['Football Turf', 'Badminton', 'Fitness Gym', 'Favrolls Cafe']
  });

  const [reviewsData, setReviewsData] = useState(null);

  useEffect(() => {
    fetch('/api/settings/public')
      .then(res => res.json())
      .then(data => {
        if (data && data.turf_name) {
          setPublicSettings(data);
        }
      })
      .catch(err => console.error('Failed to load public settings:', err));

    fetch('/api/reviews')
      .then(res => res.json())
      .then(data => setReviewsData(data))
      .catch(err => console.error('Failed to load reviews:', err));

    fetch('/api/services/my-passes')
      .then(res => res.json())
      .then(passes => {
        if (Array.isArray(passes) && passes.length > 0) {
          const formattedPasses = passes.map(p => ({
            id: p.id,
            customer_name: p.customer_name,
            customer_phone: p.customer_phone,
            date: p.valid_date || p.date,
            start_time: p.category === 'badminton' ? '06:00' : '07:00',
            end_time: p.category === 'badminton' ? '23:00' : '22:00',
            total_amount: p.price,
            advance_paid_amount: p.price,
            balance_amount: 0,
            booking_status: 'confirmed',
            balance_payment_status: 'paid_at_venue',
            slot: {
              date: p.valid_date || p.date,
              start_time: p.title,
              end_time: 'Pass Verified'
            }
          }));
          setMyBookings(prev => [...formattedPasses, ...prev]);
        }
      })
      .catch(err => console.error('Failed to load service passes:', err));
  }, []);

  // Custom Phone OTP Auth State
  const [user, setUser] = useState(null); // Contains { id, name, phone }
  const [authLoading, setAuthLoading] = useState(true);
  const [otpStep, setOtpStep] = useState('phone'); // 'phone', 'otp', 'register'
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [userNameInput, setUserNameInput] = useState('');
  const [authFormLoading, setAuthFormLoading] = useState(false);
  const [authFormError, setAuthFormError] = useState('');
  const [confirmationResult, setConfirmationResult] = useState(null);
  
  const [dates, setDates] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [seeding, setSeeding] = useState(false);
  
  // Booking Form State
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  
  // Confirmed details
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [holdData, setHoldData] = useState(null); // { orderId, bookingId, totalAmount, advanceAmount, balanceAmount, heldUntil }
  const [holdTimeLeft, setHoldTimeLeft] = useState(0);

  // Local Storage Bookings & Profile list
  const [myBookings, setMyBookings] = useState([]);
  const [profile, setProfile] = useState({ name: 'Guest Player', email: '', phone: '+91 98765 43210' });

  // Temp profile edit state
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');

  // Support Form State
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSuccess, setSupportSuccess] = useState('');

  // App Settings State
  const [settingsSMS, setSettingsSMS] = useState(true);
  const [settingsWA, setSettingsWA] = useState(true);
  const [settingsLang, setSettingsLang] = useState('english');

  // Unified function to update & sync user settings
  const updateUserSettings = async (updates) => {
    const newSMS = updates.settings_sms !== undefined ? updates.settings_sms : settingsSMS;
    const newWA = updates.settings_wa !== undefined ? updates.settings_wa : settingsWA;
    const newLang = updates.settings_lang !== undefined ? updates.settings_lang : settingsLang;

    if (updates.settings_sms !== undefined) {
      setSettingsSMS(newSMS);
      localStorage.setItem('settings_sms', newSMS);
    }
    if (updates.settings_wa !== undefined) {
      setSettingsWA(newWA);
      localStorage.setItem('settings_wa', newWA);
    }
    if (updates.settings_lang !== undefined) {
      setSettingsLang(newLang);
      localStorage.setItem('settings_lang', newLang);
    }

    const token = localStorage.getItem('jwt_token');
    if (token && user) {
      try {
        const res = await fetch('/api/users/settings', {
          method: 'PUT',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            settings_sms: newSMS,
            settings_wa: newWA,
            settings_lang: newLang
          })
        });
        if (res.ok) {
          const updatedUser = { 
            ...user, 
            settings_sms: newSMS ? 1 : 0, 
            settings_wa: newWA ? 1 : 0, 
            settings_lang: newLang 
          };
          setUser(updatedUser);
          localStorage.setItem('user_profile', JSON.stringify(updatedUser));
        }
      } catch (err) {
        console.error('Failed to sync settings to server:', err);
      }
    }
  };

  // FAQ Accordion open states
  const [openFaqIdx, setOpenFaqIdx] = useState(null);

  // Clipboard Copied notification state
  const [inviteCopied, setInviteCopied] = useState(false);

  // Rate Us feedback state
  const [ratingVal, setRatingVal] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [ratingSubmitted, setRatingSubmitted] = useState(false);


  // INTERACTIVE HOME & MODAL STATES
  const [bookingSubTab, setBookingSubTab] = useState('turf'); // 'turf', 'badminton', 'gym', 'events'
  const [serviceModal, setServiceModal] = useState(null);
  const [serviceForm, setServiceForm] = useState({ name: '', phone: '', date: '', notes: '' });
  const [serviceBookingSuccess, setServiceBookingSuccess] = useState(null);
  const [serviceLoading, setServiceLoading] = useState(false);

  const [liveTeaserText, setLiveTeaserText] = useState('Checking today\'s schedule...');
  const [liveTeaserSlotId, setLiveTeaserSlotId] = useState(null);
  const [showStickyCTA, setShowStickyCTA] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Membership & Corporate Modal States
  const [membershipModalOpen, setMembershipModalOpen] = useState(false);
  const [membershipSuccess, setMembershipSuccess] = useState(false);
  const [membershipForm, setMembershipForm] = useState({ name: '', phone: '', plan: 'All-Access Pass' });

  const [corporateModalOpen, setCorporateModalOpen] = useState(false);
  const [corporateSuccess, setCorporateSuccess] = useState(false);
  const [corporateForm, setCorporateForm] = useState({ company: '', name: '', phone: '', date: '', type: 'Tournament & Team Building' });

  const [activeFacilityDetail, setActiveFacilityDetail] = useState(null);

  const galleryImages = [
    { src: '/turf_hero.jpg', caption: 'FIFA-grade Football Turf & Stadium Lighting' },
    { src: '/images/badminton_court_real.png', caption: 'Wooden & Synthetic Badminton Courts' },
    { src: '/images/fitness_gym_real.jpg', caption: 'Cosmos Fitness Gym & Strength Training' },
    { src: '/images/favrolls_cafe_real.jpg', caption: 'Favrolls Cafe & Player Refreshment Lounge' }
  ];

  // Restore session from localStorage on Mount
  useEffect(() => {
    const initializeAuth = async () => {
      const token = localStorage.getItem('jwt_token');
      const savedUser = localStorage.getItem('user_profile');

      if (token && savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser);
          setUser(parsedUser);
          setProfile({
            name: parsedUser.name,
            email: '',
            phone: parsedUser.phone
          });

          // Load settings from user profile
          if (parsedUser.settings_sms !== undefined) {
            setSettingsSMS(parsedUser.settings_sms === 1 || parsedUser.settings_sms === true);
          }
          if (parsedUser.settings_wa !== undefined) {
            setSettingsWA(parsedUser.settings_wa === 1 || parsedUser.settings_wa === true);
          }
          if (parsedUser.settings_lang !== undefined) {
            setSettingsLang(parsedUser.settings_lang);
          }

          // Load user bookings from server
          await fetchBookings();
        } catch (err) {
          console.error("Failed to restore session:", err);
          handleSignOut();
        }
      } else {
        setMyBookings([]);
        setProfile({ name: 'Guest Player', email: '', phone: '' });

        // Load guest settings from localStorage
        const guestSMS = localStorage.getItem('settings_sms');
        const guestWA = localStorage.getItem('settings_wa');
        const guestLang = localStorage.getItem('settings_lang');

        if (guestSMS !== null) setSettingsSMS(guestSMS === 'true');
        if (guestWA !== null) setSettingsWA(guestWA === 'true');
        if (guestLang !== null) setSettingsLang(guestLang);
      }
      setAuthLoading(false);
    };

    initializeAuth();
  }, []);

  // Generate dates on Mount
  useEffect(() => {
    const list = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      list.push(d);
    }
    setDates(list);
    if (list.length > 0) {
      setSelectedDate(toLocalDateString(list[0]));
    }
  }, []);

  // Fetch slots whenever selectedDate changes and tab is 'book'
  useEffect(() => {
    if (selectedDate && currentTab === 'book') {
      fetchSlots(selectedDate);
    }
  }, [selectedDate, currentTab]);

  // Fetch Today's Live Availability Teaser whenever Home tab is active
  useEffect(() => {
    if (currentTab === 'home') {
      fetchLiveTeaser();
    }
  }, [currentTab]);

  // Scroll-triggered reveal for home page sections
  useEffect(() => {
    if (currentTab !== 'home') return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target); // animate once, then stop watching
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    // Small timeout lets React finish painting the home DOM before we query
    const timer = setTimeout(() => {
      document.querySelectorAll('.scroll-reveal').forEach(el => observer.observe(el));
    }, 60);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [currentTab, reviewsData]);

  // Reservation Hold Timer countdown
  useEffect(() => {
    if (!holdData || !holdData.heldUntil) return;
    
    const updateTimer = () => {
      const heldUntilTime = new Date(holdData.heldUntil).getTime();
      const now = Date.now();
      const rawDiff = Math.floor((heldUntilTime - now) / 1000);
      
      if (rawDiff <= 0) {
        setHoldTimeLeft(0);
        setSelectedSlot(null);
        setHoldData(null);
        setBookingError('');
        setBookingLoading(false);
        if (selectedDate) {
          fetchSlots(selectedDate, true);
        }
        return;
      }
      
      setHoldTimeLeft(rawDiff);
    };
    
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [holdData, selectedDate, currentTab]);

  // Scroll Listener for Sticky Bottom CTA
  useEffect(() => {
    const handleScroll = () => {
      if (currentTab === 'home' && window.scrollY > 380) {
        setShowStickyCTA(true);
      } else {
        setShowStickyCTA(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [currentTab]);

  // Scroll to top smoothly whenever the main tab or sub-tabs/sub-pages change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentTab, profileSub, bookingSubTab]);

  // Scroll reveal animation observer using IntersectionObserver
  useEffect(() => {
    const timer = setTimeout(() => {
      const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.05,
      };

      const handleIntersection = (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      };

      const observer = new IntersectionObserver(handleIntersection, observerOptions);
      const revealElements = document.querySelectorAll('.scroll-reveal');
      revealElements.forEach((el) => observer.observe(el));

      return () => {
        revealElements.forEach((el) => observer.unobserve(el));
        observer.disconnect();
      };
    }, 100);

    return () => clearTimeout(timer);
  }, [currentTab]);

  // Handle keyboard events in Lightbox modal
  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight') handleLightboxNext();
      if (e.key === 'ArrowLeft') handleLightboxPrev();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, lightboxIndex]);

  const fetchSlots = async (dateStr, silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/slots?date=${dateStr}`);
      if (!res.ok) {
        throw new Error('Failed to load slots');
      }
      const data = await res.json();
      setSlots(data);
    } catch (err) {
      console.error(err);
      if (!silent) {
        setError('Could not connect to server. Please ensure the backend is running.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchBookings = async () => {
    const token = localStorage.getItem('jwt_token');
    if (!token) return;
    try {
      const res = await fetch('/api/bookings', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMyBookings(data);
      } else if (res.status === 401) {
        handleSignOut();
      }
    } catch (err) {
      console.error("Failed to fetch bookings:", err);
    }
  };

  const formatDeadlineDisplay = (isoString) => {
    if (!isoString) return '';
    const dateObj = new Date(isoString);
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);

    const isToday = dateObj.toDateString() === today.toDateString();
    const isTomorrow = dateObj.toDateString() === tomorrow.toDateString();

    const timeStr = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

    if (isToday) {
      return `${timeStr} today`;
    } else if (isTomorrow) {
      return `${timeStr} tomorrow`;
    } else {
      const dateStr = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return `${dateStr} at ${timeStr}`;
    }
  };


  const fetchLiveTeaser = async () => {
    try {
      const todayStr = toLocalDateString(new Date());
      const res = await fetch(`/api/slots?date=${todayStr}`);
      if (!res.ok) throw new Error();
      const data = await res.json();

      // Filter slots starting in the future that are available
      const currentHour = new Date().getHours();
      const futureAvailable = data.filter(s => {
        const slotHour = parseInt(s.start_time.split(':')[0], 10);
        return s.status === 'available' && slotHour > currentHour;
      });

      if (futureAvailable.length > 0) {
        const nextSlot = futureAvailable[0];
        setLiveTeaserText(`Next available slot: ${formatTime12h(nextSlot.start_time)} today`);
        setLiveTeaserSlotId(nextSlot.id);
      } else {
        const totalOpenToday = data.filter(s => s.status === 'available').length;
        if (totalOpenToday > 0) {
          setLiveTeaserText(`${totalOpenToday} slots open today`);
          setLiveTeaserSlotId(null);
        } else {
          setLiveTeaserText('Fully Booked Today. Reserve tomorrow!');
          setLiveTeaserSlotId(null);
        }
      }
    } catch (err) {
      console.error('Teaser fetch failed:', err);
      setLiveTeaserText('Book your slot online now!');
      setLiveTeaserSlotId(null);
    }
  };

  const handleQuickSeed = async () => {
    setSeeding(true);
    setError('');
    try {
      const res = await fetch('/api/seed', { method: 'POST' });
      if (!res.ok) throw new Error('Seeding failed');
      await res.json();
      if (selectedDate) {
        await fetchSlots(selectedDate);
      }
      fetchLiveTeaser();
    } catch (err) {
      console.error(err);
      setError('Failed to seed slots. Please check backend connection.');
    } finally {
      setSeeding(false);
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleOpenBooking = async (slot) => {
    if (slot.status === 'booked' || slot.status === 'blocked') return;
    if (!user) {
      setError('Please log in from the Profile tab to book a slot.');
      setCurrentTab('profile');
      return;
    }
    setSelectedSlot(slot);
    setBookingLoading(true);
    setBookingError('');
    setHoldData(null);

    try {
      const token = localStorage.getItem('jwt_token');
      if (!token) throw new Error('Please log in to book a slot.');

      // Mobile UA regex
      const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      // Mouse pointer check (desktop browsers have 'fine' pointer, mobile/tablets have 'coarse' or 'none')
      const isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

      const deviceType = isMobileUA || isCoarsePointer ? 'mobile' : 'desktop';

      const res = await fetch('/api/bookings/hold', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ slot_id: slot.id, device_type: deviceType })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reserve the slot.');
      }

      setHoldData({
        orderId: data.order_id,
        bookingId: data.booking_id,
        totalAmount: data.total_amount,
        advanceAmount: data.advance_amount,
        balanceAmount: data.balance_amount,
        advancePct: data.advance_pct,
        heldUntil: new Date(data.held_until)
      });
    } catch (err) {
      console.error(err);
      setBookingError(err.message || 'Could not place reservation hold on slot.');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleCloseBooking = () => {
    setSelectedSlot(null);
    setHoldData(null);
    setBookingError('');
    setBookingLoading(false);
    // Refresh slots board silently when closing modal so the user gets up to date status
    if (selectedDate) {
      fetchSlots(selectedDate, true);
    }
  };

  const handleBookingSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!holdData) return;

    if (holdTimeLeft <= 0) {
      handleCloseBooking();
      return;
    }

    setBookingLoading(true);
    setBookingError('');

    try {
      const token = localStorage.getItem('jwt_token');
      if (!token) throw new Error('Authentication required.');

      // 1. Fetch Razorpay config
      const configRes = await fetch('/api/config/razorpay-key');
      const configData = await configRes.json();
      if (!configRes.ok) throw new Error('Failed to retrieve payment gateway configuration.');

      // 2. Load Razorpay script
      const isScriptLoaded = await loadRazorpayScript();
      if (!isScriptLoaded) {
        throw new Error('Razorpay SDK failed to load. Please check your internet connection.');
      }

      // 3. Open Razorpay checkout modal
      const options = {
        key: configData.keyId,
        amount: holdData.advanceAmount * 100, // in paise
        currency: 'INR',
        name: publicSettings.turf_name,
        description: 'Advance Payment for Turf Reservation',
        order_id: holdData.orderId,
        handler: async function (response) {
          setBookingLoading(true);
          setBookingError('');
          try {
            // 4. Verify payment with backend
            const verifyRes = await fetch('/api/bookings/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData.error || 'Payment verification failed.');
            }

            // 5. Update state
            const updatedBookings = [verifyData.booking, ...myBookings];
            setMyBookings(updatedBookings);
            setConfirmedBooking(verifyData.booking);
            setCurrentTab('passes');
            setProfileSub(null);
            
            // Clean up modal states but keep confirmedBooking
            setSelectedSlot(null);
            setHoldData(null);
          } catch (err) {
            console.error(err);
            setBookingError(err.message || 'Signature verification failed.');
          } finally {
            setBookingLoading(false);
          }
        },
        prefill: {
          name: user?.name || '',
          contact: user?.phone || ''
        },
        theme: {
          color: '#22c55e'
        },
        modal: {
          ondismiss: function () {
            setBookingLoading(false);
          }
        }
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.open();

    } catch (err) {
      console.error(err);
      setBookingError(err.message || 'An error occurred during booking process.');
      setBookingLoading(false);
    }
  };

  // Profile Edit Submission
  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!editName.trim()) return;
    try {
      if (user) {
        await updateProfile(auth.currentUser, { displayName: editName });
      }
      const updated = { ...profile, name: editName, email: editEmail };
      setProfile(updated);
      setProfileSub(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenProfileEdit = () => {
    setEditName(profile.name);
    setEditEmail(profile.email);
    setProfileSub('edit');
  };

  // Support message submission mock
  const handleSupportSubmit = (e) => {
    e.preventDefault();
    if (!supportMessage.trim()) return;
    setSupportSuccess('Support ticket created. We will message you on WhatsApp shortly!');
    setSupportMessage('');
    setTimeout(() => setSupportSuccess(''), 5000);
  };

  // Rate Us submission mock
  const handleRatingSubmit = (e) => {
    e.preventDefault();
    setRatingSubmitted(true);
    setTimeout(() => {
      setRatingSubmitted(false);
      setProfileSub(null);
      setRatingFeedback('');
    }, 3000);
  };

  // Invite clipboard copy mock
  const handleInviteCopy = () => {
    navigator.clipboard.writeText("Hey! Play at Golden Arm Turf. Book slots here: http://localhost:5173/");
    setInviteCopied(true);
    setTimeout(() => setInviteCopied(false), 2000);
  };



  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setAuthFormError('');
    if (!phoneNumber.trim()) {
      setAuthFormError('Phone number is required');
      return;
    }
    setAuthFormLoading(true);
    try {
      // Format with +91 country code if not specified
      const fullPhone = phoneNumber.startsWith('+') ? phoneNumber : `+91${phoneNumber}`;

      // Always clear the old verifier — the DOM element may have been removed
      // when the modal was closed/re-opened, causing "reCAPTCHA client element removed" error
      if (window.recaptchaVerifier) {
        try { window.recaptchaVerifier.clear(); } catch (_) {}
        window.recaptchaVerifier = null;
      }

      window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        'size': 'invisible'
      });

      const confirmation = await signInWithPhoneNumber(auth, fullPhone, window.recaptchaVerifier);
      setConfirmationResult(confirmation);
      setOtpStep('otp');
      setOtpCode('');
      console.log(`[FIREBASE AUTH] OTP sent to ${fullPhone}`);
    } catch (err) {
      console.error('Firebase sign-in request failed:', err);
      // Reset verifier on error so next attempt starts fresh
      if (window.recaptchaVerifier) {
        try { window.recaptchaVerifier.clear(); } catch (_) {}
        window.recaptchaVerifier = null;
      }
      let errMsg = err.message;
      if (err.code === 'auth/operation-not-allowed') {
        errMsg = 'Phone auth is disabled. Enable it in your Firebase console under Authentication > Sign-in method.';
      } else if (err.code === 'auth/invalid-phone-number') {
        errMsg = 'Invalid phone number format. Enter a 10-digit number.';
      }
      setAuthFormError(errMsg);
    } finally {
      setAuthFormLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setAuthFormError('');
    if (!otpCode.trim() || otpCode.length !== 6) {
      setAuthFormError('Please enter a valid 6-digit OTP code');
      return;
    }
    setAuthFormLoading(true);
    try {
      if (!confirmationResult) {
        throw new Error('No active verification session found. Try requesting another code.');
      }

      // 1. Confirm OTP with Firebase
      const result = await confirmationResult.confirm(otpCode);
      const firebaseToken = await result.user.getIdToken();

      // 2. Validate Firebase token on our backend and get/create local JWT session
      const res = await fetch('/api/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: firebaseToken })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to establish verified session');
      }

      if (data.isNewUser) {
        setOtpStep('register');
        setUserNameInput('');
      } else {
        // Sign in user
        localStorage.setItem('jwt_token', data.token);
        localStorage.setItem('user_profile', JSON.stringify(data.user));
        setUser(data.user);
        setProfile({
          name: data.user.name,
          email: '',
          phone: data.user.phone
        });

        // Load user settings
        if (data.user) {
          if (data.user.settings_sms !== undefined) {
            setSettingsSMS(data.user.settings_sms === 1 || data.user.settings_sms === true);
          }
          if (data.user.settings_wa !== undefined) {
            setSettingsWA(data.user.settings_wa === 1 || data.user.settings_wa === true);
          }
          if (data.user.settings_lang !== undefined) {
            setSettingsLang(data.user.settings_lang);
          }
        }

        // Load bookings from server
        const bookingsRes = await fetch('/api/bookings', {
          headers: { 'Authorization': `Bearer ${data.token}` }
        });
        if (bookingsRes.ok) {
          const bookingsData = await bookingsRes.json();
          setMyBookings(bookingsData);
        }

        setProfileSub(null);
        setOtpStep('phone');
      }
    } catch (err) {
      console.error('Firebase OTP verification failed:', err);
      let errMsg = err.message;
      if (err.code === 'auth/invalid-verification-code') {
        errMsg = 'Invalid verification code. Please check the code and try again.';
      } else if (err.code === 'auth/code-expired') {
        errMsg = 'Verification code has expired. Please request a new OTP.';
      }
      setAuthFormError(errMsg);
    } finally {
      setAuthFormLoading(false);
    }
  };

  const handleRegisterAccount = async (e) => {
    e.preventDefault();
    setAuthFormError('');
    if (!userNameInput.trim()) {
      setAuthFormError('Name is required');
      return;
    }
    setAuthFormLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phoneNumber, name: userNameInput })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete registration');
      }

      // Log them in
      localStorage.setItem('jwt_token', data.token);
      localStorage.setItem('user_profile', JSON.stringify(data.user));
      setUser(data.user);
      setProfile({
        name: data.user.name,
        email: '',
        phone: data.user.phone
      });

      // Load user settings
      if (data.user) {
        if (data.user.settings_sms !== undefined) {
          setSettingsSMS(data.user.settings_sms === 1 || data.user.settings_sms === true);
        }
        if (data.user.settings_wa !== undefined) {
          setSettingsWA(data.user.settings_wa === 1 || data.user.settings_wa === true);
        }
        if (data.user.settings_lang !== undefined) {
          setSettingsLang(data.user.settings_lang);
        }
      }

      setMyBookings([]); // New user has no bookings

      setProfileSub(null);
      setOtpStep('phone');
    } catch (err) {
      console.error(err);
      setAuthFormError(err.message || 'Registration failed');
    } finally {
      setAuthFormLoading(false);
    }
  };

  const handleSignOut = () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_profile');
    setUser(null);
    setMyBookings([]);
    setProfile({ name: 'Guest Player', email: '', phone: '' });
    setProfileSub(null);
    setOtpStep('phone');
    setPhoneNumber('');
    setOtpCode('');
    setConfirmationResult(null);

    // Reset settings to guest cached settings or defaults
    const guestSMS = localStorage.getItem('settings_sms');
    const guestWA = localStorage.getItem('settings_wa');
    const guestLang = localStorage.getItem('settings_lang');

    setSettingsSMS(guestSMS !== null ? guestSMS === 'true' : true);
    setSettingsWA(guestWA !== null ? guestWA === 'true' : true);
    setSettingsLang(guestLang !== null ? guestLang : 'english');
  };

  // Dynamic Stats Calculations
  const getStats = () => {
    const total = myBookings.length;
    const todayStr = toLocalDateString(new Date());
    const currentHour = new Date().getHours();

    const upcoming = myBookings.filter(b => {
      if (b.slot.date > todayStr) return true;
      if (b.slot.date === todayStr) {
        const slotHour = parseInt(b.slot.start_time.split(':')[0], 10);
        return slotHour > currentHour;
      }
      return false;
    }).length;

    return { total, upcoming };
  };

  // Cutoff eligibility checker (4 hours)
  const isEligibleForCancellation = (booking) => {
    const [year, month, day] = booking.slot.date.split('-').map(Number);
    const [hour, minute] = booking.slot.start_time.split(':').map(Number);
    const slotStartTime = new Date(year, month - 1, day, hour, minute, 0, 0);

    const timeDiffMs = slotStartTime.getTime() - Date.now();
    const timeDiffHours = timeDiffMs / (1000 * 60 * 60);
    return timeDiffHours >= 4;
  };

  const handleLightboxOpen = (idx) => {
    setLightboxIndex(idx);
    setLightboxOpen(true);
  };

  const handleLightboxNext = () => {
    setLightboxIndex((prev) => (prev + 1) % galleryImages.length);
  };

  const handleLightboxPrev = () => {
    setLightboxIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  const handleLiveTeaserClick = () => {
    setCurrentTab('book');
    const todayStr = toLocalDateString(new Date());
    if (selectedDate !== todayStr) {
      setSelectedDate(todayStr);
    }
    setTimeout(() => {
      if (liveTeaserSlotId) {
        const slotElement = document.getElementById(liveTeaserSlotId);
        if (slotElement) {
          slotElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          slotElement.classList.add('ring-2', 'ring-[#22c55e]');
          setTimeout(() => slotElement.classList.remove('ring-2', 'ring-[#22c55e]'), 2000);
        }
      }
    }, 200);
  };

  const handleServiceBookingSubmit = async (e) => {
    e.preventDefault();
    if (!serviceModal) return;
    setServiceLoading(true);

    const payload = {
      type: serviceModal.type || 'pass',
      category: serviceModal.category || 'badminton',
      title: serviceModal.title,
      customer_name: serviceForm.name || (user ? user.name : 'Guest Player'),
      customer_phone: serviceForm.phone || (user ? user.phone : '9876543210'),
      date: serviceForm.date || toLocalDateString(new Date()),
      price: serviceModal.price,
      priceDetails: serviceModal.priceDetails
    };

    try {
      const res = await fetch('/api/services/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      const passRecord = data.pass || { ...payload, id: 'CSC-' + Math.floor(100000 + Math.random() * 900000) };

      setServiceLoading(false);
      setServiceBookingSuccess(passRecord);
      setMyBookings(prev => [
        {
          id: passRecord.id,
          customer_name: passRecord.customer_name,
          customer_phone: passRecord.customer_phone,
          date: passRecord.date,
          start_time: serviceModal.category === 'badminton' ? '06:00' : '07:00',
          end_time: serviceModal.category === 'badminton' ? '23:00' : '22:00',
          total_amount: serviceModal.price,
          advance_paid_amount: serviceModal.price,
          balance_amount: 0,
          booking_status: 'confirmed',
          balance_payment_status: 'paid_at_venue',
          slot: {
            date: passRecord.date,
            start_time: serviceModal.title,
            end_time: 'Pass Verified'
          }
        },
        ...prev
      ]);
    } catch (err) {
      console.error('Failed to save service pass:', err);
      setServiceLoading(false);
    }
  };

  const todayStr = toLocalDateString(new Date());
  const nowTime = new Date();
  const currentHour = nowTime.getHours();
  const currentMin = nowTime.getMinutes();

  const activeSlots = slots.filter((slot) => {
    if (slot.date === todayStr) {
      const [slotHour, slotMin] = slot.start_time.split(':').map(Number);
      if (slotHour < currentHour) return false;
      if (slotHour === currentHour && slotMin <= currentMin) return false;
    }
    return true;
  });

  const stats = getStats();

  return (
    <div className="min-h-screen w-full bg-[#14181F] text-white selection:bg-[#FF7A29] selection:text-black">
      {/* BRAND STICKY NAVBAR */}
      <header className="sticky top-0 z-50 w-full bg-[#14181F]/95 backdrop-blur-md border-b border-white/10 px-4 md:px-12 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-all">
        <div className="flex items-center justify-between w-full lg:w-auto">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCurrentTab('home')}>
            <img src="/cosmos-logo.png" alt="Cosmos Sports City" className="w-10 h-10 object-contain" style={{ mixBlendMode: 'screen' }} />
            <div>
              <span className="font-extrabold text-sm md:text-base tracking-tight text-white block uppercase leading-none">
                Cosmos Sports City
              </span>
              <span className="text-[10px] text-[#2FD9C4] font-semibold tracking-wider flex items-center gap-1 mt-0.5">
                <MapPin className="w-2.5 h-2.5 inline" /> Malaparamba, Kozhikode
              </span>
            </div>
          </div>

          {/* User Action Button (Mobile Header) */}
          <div className="flex lg:hidden items-center gap-2">
            {user ? (
              <button
                onClick={() => { setCurrentTab('profile'); setProfileSub(null); }}
                className="flex items-center gap-1.5 bg-[#1E232C] border border-white/10 px-3 py-1 rounded-full text-xs font-bold text-white"
              >
                <div className="w-5 h-5 rounded-full bg-[#FF7A29]/20 border border-[#FF7A29] text-[#FF7A29] flex items-center justify-center text-[9px] font-black">
                  {user.name ? user.name[0].toUpperCase() : 'U'}
                </div>
                <span className="text-neutral-200 text-[11px] truncate max-w-[80px]">{user.name}</span>
              </button>
            ) : (
              <button
                onClick={() => { setCurrentTab('profile'); setProfileSub(null); }}
                className="bg-[#FF7A29] text-black font-extrabold text-[11px] px-3.5 py-1.5 rounded-full transition"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Navigation Links (Desktop & Mobile Scrollable Bar) */}
        <nav className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 lg:py-0 w-full lg:w-auto border-t lg:border-t-0 border-white/5 pt-2 lg:pt-0">
          {[
            { id: 'home', label: 'Home' },
            { id: 'book', label: 'Booking' },
            { id: 'passes', label: 'Passes' },
            { id: 'profile', label: 'Profile' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setCurrentTab(tab.id);
                setProfileSub(null);
              }}
              className={`flex-shrink-0 px-3.5 py-1.5 text-xs font-bold rounded-full transition-all ${
                currentTab === tab.id
                  ? 'bg-[#FF7A29] text-black shadow-md'
                  : 'text-neutral-300 hover:text-white bg-[#1E232C]/60 hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* User Action Button (Desktop Only) */}
        <div className="hidden lg:flex items-center gap-3">
          {user ? (
            <button
              onClick={() => { setCurrentTab('profile'); setProfileSub(null); }}
              className="flex items-center gap-2 bg-[#1E232C] border border-white/10 hover:border-[#FF7A29]/50 px-3.5 py-1.5 rounded-full text-xs font-bold text-white transition"
            >
              <div className="w-6 h-6 rounded-full bg-[#FF7A29]/20 border border-[#FF7A29] text-[#FF7A29] flex items-center justify-center text-[10px] font-black">
                {user.name ? user.name[0].toUpperCase() : 'U'}
              </div>
              <span className="text-neutral-200">{user.name}</span>
            </button>
          ) : (
            <button
              onClick={() => { setCurrentTab('profile'); setProfileSub(null); }}
              className="bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs px-5 py-2 rounded-full transition shadow-md flex items-center gap-1.5 active:scale-95"
            >
              <User className="w-3.5 h-3.5" /> Sign In
            </button>
          )}
          <a
            href="/admin"
            className="text-[10px] uppercase font-bold text-neutral-400 hover:text-[#2FD9C4] transition border border-white/10 hover:border-[#2FD9C4]/40 px-2.5 py-1.5 rounded-md"
          >
            Admin Desk
          </a>
        </div>
      </header>

      <div className="relative flex flex-col items-center pb-24 w-full mx-auto md:pb-0">
        
        {/* --- TAB CONTENT CONTAINER --- */}

        {/* 1. HOME TAB */}
        {currentTab === 'home' && (
          <main className="flex-1 w-full flex flex-col bg-[#F7F7F5] text-[#14181F]">
            
            {/* A. HERO SECTION — Full Bleed Charcoal Background */}
            <section className="relative w-full bg-[#14181F] text-white py-16 lg:py-24 px-6 md:px-16 overflow-hidden">
              {/* Background Glows & Image Overlay */}
              <div className="absolute inset-0 opacity-20 pointer-events-none">
                <img 
                  src="/turf_hero.jpg" 
                  alt="Cosmos Sports City" 
                  className="w-full h-full object-cover filter brightness-75 animate-slow-zoom"
                />
              </div>
              <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#FF7A29]/15 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute top-1/2 -right-24 w-96 h-96 bg-[#2FD9C4]/15 rounded-full blur-3xl pointer-events-none"></div>

              <div className="relative z-10 max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-12">
                
                {/* Hero Left Content */}
                <div className="flex-1 text-center lg:text-left flex flex-col items-center lg:items-start scroll-reveal">
                  
                  {/* Social Proof & Rating Badge */}
                  <div className="inline-flex items-center gap-2.5 bg-[#1E232C] border border-white/15 px-4 py-1.5 rounded-full mb-6 text-xs font-semibold shadow-lg">
                    <span className="flex items-center text-amber-400 font-bold gap-1">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> 4.2
                    </span>
                    <span className="text-neutral-400">|</span>
                    <span className="text-neutral-200">523 Google Reviews</span>
                    <span className="w-2 h-2 rounded-full bg-[#2FD9C4] animate-pulse ml-1"></span>
                    <span className="text-[#2FD9C4] text-[11px] font-bold uppercase tracking-wider hidden sm:inline">Verified Facility</span>
                  </div>

                  {user && (
                    <div className="text-xs font-bold text-[#FF7A29] uppercase tracking-widest mb-3 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 inline" /> Welcome back, {user.name}
                    </div>
                  )}

                  {/* Main Headline */}
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-tight text-white leading-[1.08] mb-4">
                    Kerala's First <br />
                    <span className="text-[#FF7A29] drop-shadow-sm">Multi-Court Sports City</span>
                  </h1>

                  <p className="text-neutral-300 text-base md:text-lg font-normal max-w-2xl leading-relaxed mb-8">
                    Kozhikode's premier 24/7 sports complex in Malaparamba. Featuring FIFA-grade football turf, wooden badminton courts, fitness gym, and Favrolls Cafe under one roof.
                  </p>

                  {/* Dual Action CTAs */}
                  <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
                    <button
                      onClick={() => setCurrentTab('book')}
                      className="w-full sm:w-auto px-8 py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-sm uppercase tracking-wider rounded-xl transition-all shadow-[0_4px_20px_rgba(255,122,41,0.35)] active:scale-95 flex items-center justify-center gap-2"
                    >
                      <Zap className="w-4 h-4 fill-black" /> Book Turf Slot Now
                    </button>
                    <button
                      onClick={() => {
                        document.querySelector('.facilities-anchor')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="w-full sm:w-auto px-8 py-4 bg-[#1E232C] hover:bg-white/10 text-white font-bold text-sm uppercase tracking-wider rounded-xl border border-white/20 transition flex items-center justify-center gap-2"
                    >
                      Explore Facilities
                    </button>
                  </div>

                  {/* Trust Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-12 pt-8 border-t border-white/10 w-full text-left">
                    <div>
                      <span className="text-2xl font-black text-white block">30+ Yrs</span>
                      <span className="text-[11px] text-neutral-400 font-medium uppercase tracking-wider block">Cosmos Heritage</span>
                    </div>
                    <div>
                      <span className="text-2xl font-black text-[#2FD9C4] block">4-in-1</span>
                      <span className="text-[11px] text-neutral-400 font-medium uppercase tracking-wider block">Sports Hub</span>
                    </div>
                    <div>
                      <span className="text-2xl font-black text-[#FF7A29] block">523★</span>
                      <span className="text-[11px] text-neutral-400 font-medium uppercase tracking-wider block">Google Reviews</span>
                    </div>
                    <div>
                      <span className="text-2xl font-black text-white block">24/7</span>
                      <span className="text-[11px] text-neutral-400 font-medium uppercase tracking-wider block">Floodlit Arena</span>
                    </div>
                  </div>

                </div>

                {/* Hero Right Visual Card */}
                <div className="w-full lg:w-[440px] bg-[#1E232C] border border-white/15 rounded-3xl p-6 shadow-2xl relative overflow-hidden scroll-reveal" style={{ transitionDelay: '150ms' }}>
                  <div className="relative h-64 rounded-2xl overflow-hidden mb-5">
                    <img 
                      src="/turf_hero.jpg" 
                      alt="Cosmos Football Arena" 
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 right-3 bg-[#14181F]/90 backdrop-blur-md px-3 py-1 rounded-full text-[11px] font-bold text-[#2FD9C4] border border-[#2FD9C4]/30 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#2FD9C4] animate-pulse"></span> Arena Live
                    </div>
                  </div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h4 className="text-lg font-bold text-white uppercase tracking-tight">Main Football Turf</h4>
                      <p className="text-xs text-neutral-400">FIFA-Certified Synthetic Grass Pitch</p>
                    </div>
                    <span className="text-sm font-black text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-lg border border-[#FF7A29]/20">
                      ₹900/hr
                    </span>
                  </div>
                  <button
                    onClick={() => setCurrentTab('book')}
                    className="w-full py-3 bg-white/10 hover:bg-[#FF7A29] hover:text-black text-white font-bold text-xs uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-2 mt-2"
                  >
                    Check Today's Available Slots
                  </button>
                </div>

              </div>
            </section>

            {/* B. LIVE AVAILABILITY TEASER STRIP */}
            <section className="w-full bg-[#1E232C] text-white px-6 py-3 border-y border-white/10">
              <div className="max-w-6xl mx-auto flex items-center justify-between text-xs font-semibold">
                <button
                  onClick={handleLiveTeaserClick}
                  className="flex items-center gap-2.5 hover:text-[#FF7A29] transition group text-left"
                >
                  <Sparkles className="w-4 h-4 text-[#FF7A29] animate-bounce" />
                  <span>{liveTeaserText}</span>
                </button>
                <button
                  onClick={() => setCurrentTab('book')}
                  className="text-[#2FD9C4] font-bold uppercase tracking-wider text-[11px] hover:underline flex items-center gap-1"
                >
                  Select Time
                </button>
              </div>
            </section>

            {/* C. NEW BENTO-GRID FACILITIES SECTION */}
            <section className="facilities-anchor w-full py-16 px-6 md:px-16 max-w-7xl mx-auto">
              <div className="text-center max-w-2xl mx-auto mb-12 scroll-reveal">
                <span className="text-xs font-bold uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/10 px-3.5 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-3">
                  Multi-Sport Destination
                </span>
                <h2 className="text-3xl md:text-4xl font-extrabold uppercase text-[#14181F] tracking-tight">
                  Our Premier Facilities
                </h2>
                <p className="text-neutral-600 text-sm font-medium mt-2">
                  Built for competitive athletes, sports enthusiasts, and fitness lovers in Kozhikode.
                </p>
              </div>

              {/* Bento Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* 1. Football Turf (Featured Large Card) */}
                <div className="md:col-span-2 bg-[#14181F] text-white rounded-3xl p-8 relative overflow-hidden cosmos-shadow-dark flex flex-col justify-between min-h-[340px] group hover:border hover:border-[#FF7A29]/50 transition-all scroll-reveal">
                  <div className="absolute inset-0 opacity-40 pointer-events-none overflow-hidden">
                    <img src="/turf_hero.jpg" alt="Football Turf Pitch" className="w-full h-full object-cover group-hover:scale-105 transition duration-700" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#14181F] via-[#14181F]/70 to-transparent"></div>
                  </div>
                  <div className="relative z-10 flex justify-between items-start">
                    <span className="bg-[#FF7A29] text-black text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full">
                      Primary Booking Arena
                    </span>
                    <span className="text-xs font-bold text-[#2FD9C4] bg-[#2FD9C4]/10 px-3 py-1 rounded-full border border-[#2FD9C4]/20">
                      5-a-side / 7-a-side
                    </span>
                  </div>
                  <div className="relative z-10 mt-16">
                    <h3 className="text-2xl md:text-3xl font-extrabold uppercase tracking-tight text-white mb-2">
                      FIFA-Grade Football Turf
                    </h3>
                    <p className="text-neutral-300 text-xs md:text-sm font-normal max-w-lg mb-6 leading-relaxed">
                      Equipped with shock-absorbent turf, high-lumens LED floodlights for 24/7 night matches, and professional pitch demarcation.
                    </p>
                    <button
                      onClick={() => { setCurrentTab('book'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      className="px-6 py-3 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg inline-flex items-center gap-2"
                    >
                      Book Hourly Slot
                    </button>
                  </div>
                </div>

                {/* 2. Badminton Courts Card */}
                <div className="bg-white rounded-3xl overflow-hidden border border-neutral-200 cosmos-shadow flex flex-col justify-between hover:shadow-xl transition-all group scroll-reveal" style={{ transitionDelay: '100ms' }}>
                  <div className="relative h-44 overflow-hidden">
                    <img src="/images/badminton_court_real.png" alt="Badminton Arena" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                    <span className="absolute bottom-3 left-3 text-[10px] font-bold text-white uppercase tracking-widest bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-md">
                      Indoor Courts
                    </span>
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-xl font-bold uppercase text-[#14181F] tracking-tight mb-2">
                        Badminton Arena
                      </h3>
                      <p className="text-neutral-600 text-xs leading-relaxed font-normal mb-4">
                        Wooden and synthetic multi-court setups with glare-free lighting and climate control for practice &amp; tournaments.
                      </p>
                    </div>
                    <button
                      onClick={() => { setCurrentTab('book'); setBookingSubTab('badminton'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      className="w-full py-2.5 bg-[#14181F] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl transition"
                    >
                      Book Badminton Pass
                    </button>
                  </div>
                </div>

                {/* 3. Fitness Gym Card */}
                <div className="bg-white rounded-3xl overflow-hidden border border-neutral-200 cosmos-shadow flex flex-col justify-between hover:shadow-xl transition-all group scroll-reveal" style={{ transitionDelay: '200ms' }}>
                  <div className="relative h-44 overflow-hidden">
                    <img src="/images/fitness_gym_real.jpg" alt="Cosmos Fitness Gym" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                    <span className="absolute bottom-3 left-3 text-[10px] font-bold text-white uppercase tracking-widest bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-md">
                      Health &amp; Strength
                    </span>
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-xl font-bold uppercase text-[#14181F] tracking-tight mb-2">
                        Cosmos Fitness Gym
                      </h3>
                      <p className="text-neutral-600 text-xs leading-relaxed font-normal mb-4">
                        State-of-the-art strength training, HOIST equipment, free weights, and floor personal trainers.
                      </p>
                    </div>
                    <button
                      onClick={() => { setCurrentTab('book'); setBookingSubTab('gym'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      className="w-full py-2.5 bg-[#14181F] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl transition"
                    >
                      Book Gym Membership
                    </button>
                  </div>
                </div>

                {/* 4. Favrolls Cafe Card */}
                <div className="md:col-span-2 bg-[#1E232C] text-white rounded-3xl p-6 md:p-8 border border-white/10 cosmos-shadow-dark flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden group scroll-reveal" style={{ transitionDelay: '300ms' }}>
                  <div className="w-full md:w-1/2 h-48 md:h-full rounded-2xl overflow-hidden relative flex-shrink-0">
                    <img src="/images/favrolls_cafe_real.jpg" alt="Favrolls Cafe" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
                  </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="inline-flex items-center gap-2 bg-[#FF7A29]/10 text-[#FF7A29] text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full mb-3 border border-[#FF7A29]/20">
                        <Coffee className="w-3.5 h-3.5" /> On-site Sports Lounge
                      </div>
                      <h3 className="text-2xl font-bold uppercase tracking-tight text-white mb-2">
                        Favrolls Cafe & Refreshment Hub
                      </h3>
                      <p className="text-neutral-300 text-xs md:text-sm font-normal leading-relaxed mb-4">
                        Fuel up before or after your match with fresh juices, protein shakes, specialty coffee, and snacks right inside the venue.
                      </p>
                    </div>
                    <div className="bg-[#14181F] p-3 rounded-xl border border-white/10 inline-flex items-center gap-4">
                      <span className="text-xs text-neutral-400 font-medium">Open Daily: <strong className="text-[#2FD9C4]">6:00 AM - 11:30 PM</strong></span>
                    </div>
                  </div>
                </div>

              </div>
            </section>

            {/* D. WHY CHOOSE COSMOS SPORTS CITY (Moved Below Facilities Grid) */}
            <section className="w-full bg-[#14181F] text-white py-16 px-6 md:px-16 border-t border-white/10">
              <div className="max-w-7xl mx-auto">
                <div className="text-center max-w-xl mx-auto mb-12 scroll-reveal">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#2FD9C4] bg-[#2FD9C4]/10 px-3 py-1 rounded-full border border-[#2FD9C4]/20">
                    The Multi-Sport Advantage
                  </span>
                  <h2 className="text-3xl font-extrabold uppercase text-white tracking-tight mt-3">
                    Why Play At Cosmos Sports City
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[
                    { icon: ShieldCheck, color: 'text-[#FF7A29]', title: '30+ Years Heritage', desc: 'Part of Cosmos Sports Group established in 1990 across Kozhikode and Dubai.' },
                    { icon: Zap, color: 'text-[#2FD9C4]', title: 'Instant Online Hold', desc: 'Atomic slot reservation system locking your game time instantly with zero double-booking.' },
                    { icon: CheckCircle2, color: 'text-emerald-400', title: 'Clean Lockers & Showers', desc: 'Hygienic changing rooms, hot showers, and dedicated lockable storage for players.' },
                    { icon: MapPin, color: 'text-amber-400', title: 'Malaparamba Location', desc: 'Located centrally in Kozhikode with expansive paved parking for cars & bikes.' }
                  ].map((item, idx) => {
                    const IconComp = item.icon;
                    return (
                      <div key={idx} className="bg-[#1E232C] border border-white/10 rounded-2xl p-6 hover:border-white/30 transition scroll-reveal" style={{ transitionDelay: `${idx * 100}ms` }}>
                        <IconComp className={`w-8 h-8 ${item.color} mb-4`} />
                        <h4 className="text-lg font-bold text-white uppercase tracking-tight mb-2">{item.title}</h4>
                        <p className="text-neutral-400 text-xs leading-relaxed">{item.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* E. MEMBERSHIP PROGRAMS TEASER SECTION */}
            <section className="w-full py-16 px-6 md:px-16 max-w-7xl mx-auto">
              <div className="bg-gradient-to-br from-[#14181F] to-[#1E232C] text-white rounded-3xl p-8 md:p-12 shadow-2xl relative overflow-hidden border border-white/15 scroll-reveal">
                <div className="absolute -right-16 -bottom-16 w-80 h-80 bg-[#FF7A29]/10 rounded-full blur-3xl pointer-events-none"></div>
                <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
                  <div className="max-w-2xl">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-3">
                      Exclusive Pass Offerings
                    </span>
                    <h2 className="text-3xl md:text-4xl font-extrabold uppercase text-white tracking-tight mb-3">
                      Monthly Membership Programs
                    </h2>
                    <p className="text-neutral-300 text-sm leading-relaxed mb-6 font-normal">
                      Regular player at Cosmos Sports City? Unlock discounted monthly access passes for Badminton Courts, Fitness Gym, and priority Football Turf bookings.
                    </p>
                    <div className="flex flex-wrap gap-4 text-xs text-neutral-300 font-medium">
                      <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#2FD9C4]" /> All-Access Gym Pass</span>
                      <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#2FD9C4]" /> Badminton Monthly Membership</span>
                      <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-[#2FD9C4]" /> Priority Slot Reservations</span>
                    </div>
                  </div>

                  <div className="w-full lg:w-auto flex flex-col sm:flex-row gap-4">
                    <button
                      onClick={() => setMembershipModalOpen(true)}
                      className="px-8 py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg text-center"
                    >
                      Ask About Memberships
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* F. CORPORATE & TEAM BUILDING EVENTS SECTION */}
            <section className="w-full py-12 px-6 md:px-16 max-w-7xl mx-auto border-t border-neutral-200">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                <div className="scroll-reveal">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#14181F] bg-[#14181F]/5 px-3 py-1 rounded-full border border-neutral-300 inline-block mb-3">
                    Corporate Sports Days
                  </span>
                  <h2 className="text-3xl font-extrabold uppercase text-[#14181F] tracking-tight mb-4">
                    Host Tournaments &amp; Corporate Events
                  </h2>
                  <p className="text-neutral-600 text-sm leading-relaxed mb-6">
                    Cosmos Sports City hosts corporate football leagues, company sports days, and badminton tournaments with full venue reservations, catering by Favrolls Cafe, and professional refereeing.
                  </p>
                  <button
                    onClick={() => setCorporateModalOpen(true)}
                    className="px-8 py-3.5 bg-[#14181F] hover:bg-black text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition inline-flex items-center gap-2"
                  >
                    <Users className="w-4 h-4 text-[#2FD9C4]" /> Inquire for Corporate Events
                  </button>
                </div>
                <div className="bg-[#1E232C] text-white p-6 rounded-3xl border border-white/10 cosmos-shadow scroll-reveal" style={{ transitionDelay: '150ms' }}>
                  <h4 className="text-sm font-bold uppercase tracking-wider text-[#FF7A29] mb-4">Event Package Highlights</h4>
                  <ul className="space-y-3 text-xs text-neutral-300">
                    <li className="flex items-start gap-2">
                      <span className="text-[#2FD9C4] font-bold">✓</span> Exclusive multi-court facility booking (Turf + Badminton)
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#2FD9C4] font-bold">✓</span> On-site tournament scoring, referee support, and trophies
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#2FD9C4] font-bold">✓</span> Custom catering &amp; hydration stations powered by Favrolls Cafe
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-[#2FD9C4] font-bold">✓</span> Ample parking for 50+ vehicles in Malaparamba
                    </li>
                  </ul>
                </div>
              </div>
            </section>

            {/* G. PHOTO GALLERY SECTION */}
            <section className="gallery-anchor w-full py-16 bg-[#14181F] text-white px-6 md:px-16 border-t border-white/10 overflow-hidden">
              <div className="max-w-7xl mx-auto">
                <div className="text-center max-w-xl mx-auto mb-6 scroll-reveal">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#FF7A29]">Interactive 3D Tour</span>
                  <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white mt-1">Facility Gallery</h2>
                  <p className="text-xs text-neutral-400 font-medium mt-2">
                    Drag horizontally or scroll to rotate through our multi-sport arena &amp; fitness club
                  </p>
                </div>

                <div style={{ height: '520px', position: 'relative', transitionDelay: '100ms' }} className="w-full scroll-reveal">
                  <CircularGallery
                    bend={0}
                    textColor="#2FD9C4"
                    borderRadius={0.06}
                    scrollSpeed={2.5}
                    scrollEase={0.04}
                    items={[
                      { image: '/turf_hero.jpg', text: 'FIFA Football Turf' },
                      { image: '/images/badminton_court_real.png', text: 'Badminton Courts' },
                      { image: '/images/fitness_gym_real.jpg', text: 'Cosmos Fitness Gym' },
                      { image: '/images/favrolls_cafe_real.jpg', text: 'Favrolls Cafe Lounge' },
                      { image: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80', text: 'Strength & Conditioning' },
                      { image: '/images/corporate_tournament.jpg', text: 'Corporate Tournaments' }
                    ]}
                  />
                </div>
              </div>
            </section>

            {/* H. REVIEWS & TESTIMONIALS SECTION */}
            {reviewsData && reviewsData.reviews && Array.isArray(reviewsData.reviews) && reviewsData.reviews.length > 0 && (
              <section className="w-full py-16 px-6 md:px-16 bg-white border-t border-neutral-200 text-[#14181F]">
                <div className="max-w-7xl mx-auto text-center scroll-reveal">
                  <div className="flex flex-col sm:flex-row justify-between items-center mb-10 gap-4">
                    <div className="text-left">
                      <span className="text-xs font-bold text-neutral-500 uppercase tracking-widest block mb-1">
                        Verified Google Social Proof
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-3xl font-black text-[#14181F]">{reviewsData.rating || 4.2}</span>
                        <span className="text-amber-500 text-lg font-black">★★★★★</span>
                        <span className="text-xs text-neutral-600 font-bold uppercase">
                          ({reviewsData.total_ratings || 523} Google Reviews)
                        </span>
                      </div>
                    </div>
                    <a
                      href="https://maps.google.com/?q=Cosmos+Sports+City+Malaparamba+Kozhikode"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-2.5 border border-[#14181F] text-[#14181F] hover:bg-[#14181F] hover:text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition"
                    >
                      View on Google Maps
                    </a>
                  </div>

                  <div className="w-full flex justify-center py-6 overflow-hidden min-h-[260px]">
                    <BounceCards
                      cards={reviewsData.reviews.slice(0, 5).map((r, idx) => (
                        <div key={idx} className="w-full h-full flex flex-col justify-between p-5 text-left select-none bg-[#14181F] text-white rounded-2xl border border-white/10">
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-bold text-white uppercase truncate max-w-[140px]">
                                {r.author_name}
                              </span>
                              <span className="text-amber-400 text-xs">
                                {"★".repeat(Math.round(r.rating || 5))}
                              </span>
                            </div>
                            <p className="text-xs text-neutral-300 font-normal leading-relaxed line-clamp-4">
                              "{r.text}"
                            </p>
                          </div>
                          <span className="text-[10px] text-neutral-400 font-semibold uppercase block mt-2">
                            {r.relative_time_description}
                          </span>
                        </div>
                      ))}
                      containerWidth={340}
                      containerHeight={230}
                      animationDelay={0.2}
                      animationStagger={0.06}
                      enableHover={true}
                    />
                  </div>
                </div>
              </section>
            )}

            {/* I. LOCATION & CONTACT DETAILS */}
            <section className="w-full py-16 px-6 md:px-16 bg-[#14181F] text-white border-t border-white/10">
              <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                <div className="scroll-reveal">
                  <span className="text-xs font-bold text-[#FF7A29] uppercase tracking-widest block mb-2">Venue Location</span>
                  <h2 className="text-3xl font-extrabold uppercase tracking-tight text-white mb-4">Visit Cosmos Sports City</h2>
                  <p className="text-neutral-400 text-xs md:text-sm leading-relaxed mb-6">
                    Situated at Malaparamba junction, Kozhikode. Easily accessible with dedicated parking facilities for players, members, and event guests.
                  </p>
                  
                  <div className="space-y-3 text-xs text-neutral-300">
                    <div className="flex items-center gap-3">
                      <MapPin className="w-4 h-4 text-[#FF7A29]" />
                      <span>Cosmos Sports City, Malaparamba, Kozhikode, Kerala 673009</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="w-4 h-4 text-[#2FD9C4]" />
                      <span>Open 24 Hours • 7 Days a Week</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="w-4 h-4 text-emerald-400" />
                      <span>Helpline: +91 98765 43210</span>
                    </div>
                  </div>
                </div>

                <div className="h-[280px] rounded-3xl overflow-hidden border border-white/15 shadow-2xl scroll-reveal" style={{ transitionDelay: '150ms' }}>
                  <iframe
                    title="Cosmos Sports City Location Map"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    loading="lazy"
                    allowFullScreen
                    src="https://maps.google.com/maps?q=Cosmos+Sports+City+Malaparamba+Kozhikode&t=&z=15&ie=UTF8&iwloc=&output=embed"
                  ></iframe>
                </div>
              </div>
            </section>

          </main>
        )}

      {/* 2. BOOK TAB */}
      {currentTab === 'book' && (
        <main className="flex-1 w-full flex flex-col px-4 md:px-12 py-8 max-w-6xl mx-auto text-[#14181F]">
          
          {/* Sub-Tab Sport Selector Bar */}
          <div className="flex items-center gap-2 mb-8 overflow-x-auto no-scrollbar pb-2">
            {[
              { id: 'turf', label: '1. Football Turf', icon: Zap },
              { id: 'badminton', label: '2. Badminton', icon: ShieldCheck },
              { id: 'gym', label: '3. Gym', icon: Dumbbell },
              { id: 'events', label: '4. Events & Corporate', icon: Trophy }
            ].map(sub => (
              <button
                key={sub.id}
                onClick={() => setBookingSubTab(sub.id)}
                className={`px-5 py-3 rounded-2xl font-extrabold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                  bookingSubTab === sub.id
                    ? 'bg-[#14181F] text-white shadow-lg border border-[#FF7A29]'
                    : 'bg-white text-neutral-600 border border-neutral-200 hover:bg-neutral-50 hover:text-black'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {/* 1. FOOTBALL TURF SUB-TAB */}
          {bookingSubTab === 'turf' && (
            <div className="space-y-8 animate-fade-scale">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20">
                    Football Turf Schedule
                  </span>
                  <h2 className="text-2xl md:text-3xl font-extrabold uppercase tracking-tight text-[#14181F] mt-2">
                    Select Game Date
                  </h2>
                </div>
                <span className="text-xs text-neutral-500 font-medium mt-1 sm:mt-0">
                  1-Hour Slots • 10-Min Reserved Lock
                </span>
              </div>

              {/* Horizontal Date Picker */}
              <div className="flex gap-3 overflow-x-auto pb-3 no-scrollbar scroll-smooth">
                {dates.map((dateObj, idx) => {
                  const dateStr = toLocalDateString(dateObj);
                  const isSelected = selectedDate === dateStr;
                  const isToday = idx === 0;
                  
                  const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
                  const dayNum = dateObj.getDate();
                  const monthName = dateObj.toLocaleDateString('en-US', { month: 'short' });

                  return (
                    <button
                      key={dateStr}
                      onClick={() => setSelectedDate(dateStr)}
                      className={`flex-shrink-0 flex flex-col items-center justify-center w-20 h-22 rounded-2xl border transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#FF7A29] border-[#FF7A29] text-black font-extrabold shadow-lg scale-105'
                          : 'bg-white border-neutral-200 text-neutral-600 hover:border-[#FF7A29]/40 hover:text-black'
                      }`}
                    >
                      <span className="text-[10px] uppercase font-bold tracking-wider opacity-90">
                        {isToday ? 'Today' : dayName}
                      </span>
                      <span className="text-xl font-black tracking-tight leading-none my-1">
                        {dayNum}
                      </span>
                      <span className="text-[9px] uppercase font-semibold opacity-80">
                        {monthName}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 bg-white border border-neutral-200 rounded-3xl p-6 md:p-8 cosmos-shadow">
                <div className="flex justify-between items-center mb-6 border-b border-neutral-100 pb-4">
                  <div>
                    <h3 className="text-lg font-extrabold uppercase tracking-tight text-[#14181F]">
                      Available Time Slots ({formatDateDisplayShort(selectedDate)})
                    </h3>
                    <p className="text-xs text-neutral-500 font-medium">Select a slot to hold and proceed to instant payment</p>
                  </div>
                  {activeSlots.length > 0 && (
                    <span className="text-xs font-bold text-[#FF7A29] bg-[#FF7A29]/10 px-3.5 py-1.5 rounded-full border border-[#FF7A29]/20">
                      {activeSlots.filter(s => s.status === 'available').length} Open Slots
                    </span>
                  )}
                </div>

                {error && (
                  <div className="border border-red-200 bg-red-50 p-6 rounded-2xl text-center mb-6">
                    <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-2" />
                    <p className="text-xs text-neutral-800 font-bold mb-4">{error}</p>
                    <button 
                      onClick={() => fetchSlots(selectedDate)}
                      className="px-5 py-2.5 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition"
                    >
                      Retry Loading Slots
                    </button>
                  </div>
                )}

                {!loading && !error && activeSlots.length === 0 && (
                  <div className="border border-neutral-200 bg-neutral-50 p-8 rounded-2xl text-center mb-6 flex flex-col items-center">
                    <Calendar className="w-12 h-12 text-neutral-400 mb-3" />
                    <p className="text-sm font-bold text-[#14181F] mb-1 uppercase tracking-wider">No Slots Available For Selected Date</p>
                    <p className="text-xs text-neutral-500 mb-6 max-w-sm">
                      Hourly booking slots have not been generated for {formatDateDisplayShort(selectedDate)}.
                    </p>
                    <button
                      onClick={handleQuickSeed}
                      disabled={seeding}
                      className="px-8 py-3.5 bg-[#FF7A29] text-black hover:bg-[#ff8a42] text-xs font-extrabold uppercase tracking-wider rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50 shadow-md"
                    >
                      {seeding ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Generating 24-Hour Slots...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" /> Auto-Generate 24-Hour Slots
                        </>
                      )}
                    </button>
                  </div>
                )}

                {loading && (
                  <div className="flex flex-col items-center justify-center py-20">
                    <Loader2 className="w-10 h-10 text-[#FF7A29] animate-spin mb-3" />
                    <p className="text-xs text-neutral-500 uppercase tracking-widest font-bold">Querying pitch schedule...</p>
                  </div>
                )}

                {!loading && !error && activeSlots.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 max-h-[60vh] overflow-y-auto pr-1 no-scrollbar pb-6">
                    {activeSlots.map((slot) => {
                      const isBooked = slot.status === 'booked' || slot.status === 'blocked';
                      const isHeldByOthers = slot.status === 'held' && slot.held_by_user_id !== user?.id;
                      const isHeldByMe = slot.status === 'held' && slot.held_by_user_id === user?.id;
                      const isDisabled = isBooked || isHeldByOthers;

                      return (
                        <button
                          id={slot.id}
                          key={slot.id}
                          onClick={() => handleOpenBooking(slot)}
                          disabled={isDisabled}
                          className={`p-4 rounded-2xl border flex flex-col text-left slot-tap-feedback relative transition-all ${
                            isDisabled
                              ? 'bg-[#1E232C] border-transparent text-neutral-500 cursor-not-allowed select-none'
                              : isHeldByMe
                                ? 'bg-[#14181F] border-[#2FD9C4] text-white shadow-lg'
                                : 'bg-white border-neutral-200 text-[#14181F] hover:border-[#FF7A29] hover:shadow-md'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-3 w-full">
                            <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                              isDisabled 
                                ? 'bg-neutral-800 text-neutral-400' 
                                : 'bg-[#FF7A29]/10 text-[#FF7A29] border border-[#FF7A29]/30'
                            }`}>
                              ₹{slot.price}
                            </span>

                            {isBooked && (
                              <span className="text-[10px] uppercase font-bold text-neutral-500">
                                Booked
                              </span>
                            )}
                            {isHeldByOthers && (
                              <span className="text-[10px] uppercase font-bold text-neutral-500">
                                Held
                              </span>
                            )}
                            {isHeldByMe && (
                              <span className="text-[10px] uppercase font-bold text-[#2FD9C4] animate-pulse">
                                Your Hold
                              </span>
                            )}
                          </div>
                          
                          <span className={`text-base font-extrabold tracking-tight ${
                            isDisabled ? 'text-neutral-500' : 'text-[#14181F]'
                          }`}>
                            {formatTime12h(slot.start_time)}
                          </span>
                          <span className={`text-xs font-semibold mt-0.5 ${
                            isDisabled ? 'text-neutral-600' : 'text-neutral-500'
                          }`}>
                            to {formatTime12h(slot.end_time)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. BADMINTON SUB-TAB */}
          {bookingSubTab === 'badminton' && (
            <div className="space-y-8 animate-fade-scale">
              <div className="bg-[#14181F] text-white rounded-3xl p-8 cosmos-shadow-dark relative overflow-hidden">
                <div className="relative z-10 max-w-2xl">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#2FD9C4] bg-[#2FD9C4]/10 px-3.5 py-1 rounded-full border border-[#2FD9C4]/30 inline-block mb-3">
                    Badminton Arena
                  </span>
                  <h2 className="text-3xl font-extrabold uppercase tracking-tight text-white mb-2">
                    Wooden &amp; Synthetic Badminton Courts
                  </h2>
                  <p className="text-neutral-300 text-sm font-normal leading-relaxed">
                    Book guest spot passes, court hours, or join our official Monday to Friday Monthly Badminton Coaching.
                  </p>
                </div>
              </div>

              {/* Spot Booking / Guest Play Section (Image 1 Reference) */}
              <div className="space-y-4">
                <h3 className="text-lg font-extrabold uppercase tracking-tight text-[#14181F] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#FF7A29]" /> Guest Play (Spot Booking)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  {/* Per Head Guest Play */}
                  <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow hover:border-[#FF7A29] transition flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-3">
                        Guest Spot Pass
                      </span>
                      <h4 className="text-xl font-extrabold text-[#14181F] uppercase mb-1">Per Head Entry</h4>
                      <p className="text-xs text-neutral-500 font-medium mb-4">Single player guest spot pass for open court access</p>
                      <div className="text-3xl font-black text-[#14181F] mb-4">
                        ₹200 <span className="text-xs font-semibold text-neutral-500">/ per head</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'badminton',
                        type: 'badminton_guest',
                        title: 'Badminton Guest Spot Pass',
                        subtitle: 'Single Player Guest Entry Pass',
                        price: 200,
                        priceDetails: '₹200 / per head spot booking'
                      })}
                      className="w-full py-3 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Book Guest Spot Pass
                    </button>
                  </div>

                  {/* Day Court Hour */}
                  <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow hover:border-[#2FD9C4] transition flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#2FD9C4] bg-[#2FD9C4]/10 px-3 py-1 rounded-full border border-[#2FD9C4]/30 inline-block mb-3">
                        Day Slot (6 AM - 5 PM)
                      </span>
                      <h4 className="text-xl font-extrabold text-[#14181F] uppercase mb-1">Court Hourly Rate</h4>
                      <p className="text-xs text-neutral-500 font-medium mb-4">Full court reservation during daytime hours</p>
                      <div className="text-3xl font-black text-[#14181F] mb-4">
                        ₹400 <span className="text-xs font-semibold text-neutral-500">/ hour</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'badminton',
                        type: 'badminton_court_day',
                        title: 'Badminton Court Pass (6 AM - 5 PM)',
                        subtitle: 'Daytime Full Court Reservation',
                        price: 400,
                        priceDetails: '₹400 / hour (Daytime Slot)'
                      })}
                      className="w-full py-3 bg-[#14181F] hover:bg-[#1E232C] text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Reserve Day Court
                    </button>
                  </div>

                  {/* Peak Court Hour */}
                  <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow hover:border-[#FF7A29] transition flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/30 inline-block mb-3">
                        Peak Slot (5 PM - 11 PM)
                      </span>
                      <h4 className="text-xl font-extrabold text-[#14181F] uppercase mb-1">Peak Evening Court</h4>
                      <p className="text-xs text-neutral-500 font-medium mb-4">Prime evening lights full court reservation</p>
                      <div className="text-3xl font-black text-[#14181F] mb-4">
                        ₹500 <span className="text-xs font-semibold text-neutral-500">/ hour</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'badminton',
                        type: 'badminton_court_peak',
                        title: 'Badminton Court Pass (5 PM - 11 PM)',
                        subtitle: 'Peak Evening Full Court Reservation',
                        price: 500,
                        priceDetails: '₹500 / hour (Peak Evening Slot)'
                      })}
                      className="w-full py-3 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Reserve Peak Court
                    </button>
                  </div>

                </div>
              </div>

              {/* Badminton Monthly Memberships Section */}
              <div className="space-y-4 pt-4 border-t border-neutral-200">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-extrabold uppercase tracking-tight text-[#14181F] flex items-center gap-2">
                    <Star className="w-5 h-5 text-[#FF7A29]" /> Badminton Monthly Memberships
                  </h3>
                  <span className="text-xs text-neutral-500 font-medium">Regular monthly play pass &amp; dual combo pass</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Badminton Only Membership - ₹1,000 */}
                  <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow hover:border-[#FF7A29] transition flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-3">
                        Monthly Membership
                      </span>
                      <h4 className="text-xl font-extrabold text-[#14181F] uppercase mb-1">Badminton Regular Pass</h4>
                      <p className="text-xs text-neutral-500 font-medium mb-4">Unlimited monthly court access during member hours &amp; priority booking slot holding</p>
                      <div className="text-3xl font-black text-[#14181F] mb-4">
                        ₹1,000 <span className="text-xs font-semibold text-neutral-500">/ month</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'badminton',
                        type: 'badminton_membership',
                        title: 'Badminton Monthly Membership',
                        subtitle: 'Unlimited Monthly Badminton Court Pass',
                        price: 1000,
                        priceDetails: '₹1,000 / month (Badminton Membership)'
                      })}
                      className="w-full py-3.5 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Join Badminton Membership
                    </button>
                  </div>

                  {/* Combo Gym + Badminton Membership - ₹2,000 */}
                  <div className="bg-gradient-to-br from-[#14181F] to-[#1E232C] text-white border-2 border-[#2FD9C4] rounded-3xl p-6 shadow-xl flex flex-col justify-between relative overflow-hidden">
                    <div className="absolute top-3 right-3 bg-[#2FD9C4] text-black text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full">
                      Save ₹500
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#2FD9C4] bg-[#2FD9C4]/10 px-3 py-1 rounded-full border border-[#2FD9C4]/30 inline-block mb-3">
                        Super Combo Pass
                      </span>
                      <h4 className="text-xl font-extrabold text-white uppercase mb-1">Gym + Badminton Combo</h4>
                      <p className="text-xs text-neutral-300 font-medium mb-4">Full 30-day monthly access to both Cosmos Fitness Gym AND Badminton Courts</p>
                      <div className="text-3xl font-black text-[#2FD9C4] mb-4">
                        ₹2,000 <span className="text-xs font-semibold text-neutral-400">/ month</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'combo',
                        type: 'combo_membership',
                        title: 'Gym + Badminton Combo Membership',
                        subtitle: 'Full Access to Gym Floor & Badminton Courts',
                        price: 2000,
                        priceDetails: '₹2,000 / month (Dual Gym & Badminton Membership)'
                      })}
                      className="w-full py-3.5 bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Join Combo Membership
                    </button>
                  </div>
                </div>
              </div>

              {/* Badminton Coaching Section */}
              <div className="bg-gradient-to-r from-[#14181F] to-[#1E232C] text-white rounded-3xl p-8 border border-white/15 shadow-xl">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/30 inline-block mb-3">
                      Official Training Academy
                    </span>
                    <h3 className="text-2xl font-extrabold uppercase tracking-tight text-white mb-2">
                      Badminton Coaching Program
                    </h3>
                    <p className="text-xs text-neutral-300 font-medium max-w-xl leading-relaxed">
                      Professional coaching for players of all levels. Includes footwork drills, smash technique, endurance conditioning, and competitive matches.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 mt-4 text-xs font-semibold text-[#2FD9C4]">
                      <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4 text-[#FF7A29]" /> Monday to Friday (5 Days/Wk)</span>
                      <span className="flex items-center gap-1.5"><Award className="w-4 h-4 text-[#FF7A29]" /> Certified Coaches</span>
                    </div>
                  </div>
                  <div className="bg-[#14181F] border border-white/15 rounded-2xl p-6 text-center shrink-0 w-full md:w-auto">
                    <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider block">Monthly Coaching Fee</span>
                    <div className="text-4xl font-black text-[#FF7A29] my-2">₹3,500</div>
                    <span className="text-[10px] text-neutral-400 uppercase tracking-widest block mb-4">Monday – Friday</span>
                    <button
                      onClick={() => setServiceModal({
                        category: 'badminton',
                        type: 'badminton_coaching',
                        title: 'Badminton Coaching Program',
                        subtitle: 'Monday to Friday Monthly Academy Training',
                        price: 3500,
                        priceDetails: '₹3,500 / month (Mon - Fri)'
                      })}
                      className="w-full px-8 py-3.5 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg cursor-pointer"
                    >
                      Enroll for Coaching
                    </button>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* 3. GYM SUB-TAB */}
          {bookingSubTab === 'gym' && (
            <div className="space-y-8 animate-fade-scale">
              <div className="bg-[#14181F] text-white rounded-3xl p-8 cosmos-shadow-dark relative overflow-hidden">
                <div className="relative z-10 max-w-2xl">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/10 px-3.5 py-1 rounded-full border border-[#FF7A29]/30 inline-block mb-3">
                    Fitness &amp; Personal Training
                  </span>
                  <h2 className="text-3xl font-extrabold uppercase tracking-tight text-white mb-2">
                    Cosmos Fitness Gym
                  </h2>
                  <p className="text-neutral-300 text-sm font-normal leading-relaxed">
                    Featuring state-of-the-art HOIST strength machines, free weights, cardio floor, and 1-on-1 personal trainers.
                  </p>
                </div>
              </div>

              {/* Gym Guest Play (Spot Booking) */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-8 cosmos-shadow flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-2">
                    Guest Play (Spot Booking)
                  </span>
                  <h3 className="text-2xl font-extrabold text-[#14181F] uppercase mb-1">Gym Guest Day Pass</h3>
                  <p className="text-xs text-neutral-500 font-medium">Single-day unlimited access to gym floor, cardio equipment, and strength area</p>
                </div>
                <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
                  <div className="text-right">
                    <span className="text-xs text-neutral-500 font-bold uppercase block">Per Head Rate</span>
                    <span className="text-3xl font-black text-[#14181F]">₹200</span>
                  </div>
                  <button
                    onClick={() => setServiceModal({
                      category: 'gym',
                      type: 'gym_guest',
                      title: 'Gym Guest Day Pass',
                      subtitle: 'Single Day Unlimited Gym Access',
                      price: 200,
                      priceDetails: '₹200 / per head spot booking'
                    })}
                    className="px-8 py-3.5 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                  >
                    Get Guest Pass
                  </button>
                </div>
              </div>

              {/* Gym Monthly Memberships Section */}
              <div className="space-y-4 pt-4 border-t border-neutral-200">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-extrabold uppercase tracking-tight text-[#14181F] flex items-center gap-2">
                    <Star className="w-5 h-5 text-[#FF7A29]" /> Gym Monthly Memberships
                  </h3>
                  <span className="text-xs text-neutral-500 font-medium">Regular monthly gym pass &amp; dual combo pass</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Gym Only Membership - ₹1,500 */}
                  <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow hover:border-[#FF7A29] transition flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-3">
                        Monthly Membership
                      </span>
                      <h4 className="text-xl font-extrabold text-[#14181F] uppercase mb-1">Cosmos Gym Regular Pass</h4>
                      <p className="text-xs text-neutral-500 font-medium mb-4">Unlimited 30-day access to gym floor, strength machines, cardio area &amp; locker facilities</p>
                      <div className="text-3xl font-black text-[#14181F] mb-4">
                        ₹1,500 <span className="text-xs font-semibold text-neutral-500">/ month</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'gym',
                        type: 'gym_membership',
                        title: 'Cosmos Gym Monthly Membership',
                        subtitle: 'Unlimited Monthly Gym & Strength Pass',
                        price: 1500,
                        priceDetails: '₹1,500 / month (Gym Membership)'
                      })}
                      className="w-full py-3.5 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Join Gym Membership
                    </button>
                  </div>

                  {/* Combo Gym + Badminton Membership - ₹2,000 */}
                  <div className="bg-gradient-to-br from-[#14181F] to-[#1E232C] text-white border-2 border-[#2FD9C4] rounded-3xl p-6 shadow-xl flex flex-col justify-between relative overflow-hidden">
                    <div className="absolute top-3 right-3 bg-[#2FD9C4] text-black text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full">
                      Save ₹500
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#2FD9C4] bg-[#2FD9C4]/10 px-3 py-1 rounded-full border border-[#2FD9C4]/30 inline-block mb-3">
                        Super Combo Pass
                      </span>
                      <h4 className="text-xl font-extrabold text-white uppercase mb-1">Gym + Badminton Combo</h4>
                      <p className="text-xs text-neutral-300 font-medium mb-4">Full 30-day monthly access to both Cosmos Fitness Gym AND Badminton Courts</p>
                      <div className="text-3xl font-black text-[#2FD9C4] mb-4">
                        ₹2,000 <span className="text-xs font-semibold text-neutral-400">/ month</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'combo',
                        type: 'combo_membership',
                        title: 'Gym + Badminton Combo Membership',
                        subtitle: 'Full Access to Gym Floor & Badminton Courts',
                        price: 2000,
                        priceDetails: '₹2,000 / month (Dual Gym & Badminton Membership)'
                      })}
                      className="w-full py-3.5 bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Join Combo Membership
                    </button>
                  </div>
                </div>
              </div>

              {/* Personal Training Section (Image 2 Reference) */}
              <div className="space-y-4 pt-4 border-t border-neutral-200">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-extrabold uppercase tracking-tight text-[#14181F] flex items-center gap-2">
                    <Dumbbell className="w-5 h-5 text-[#FF7A29]" /> Personal Training Packages
                  </h3>
                  <span className="text-xs text-neutral-500 font-medium">Includes dedicated coach, custom workout &amp; diet plan</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  {/* PT Package 1 (13 Days) */}
                  <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow hover:border-[#FF7A29] transition flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-3">
                        13 Sessions
                      </span>
                      <h4 className="text-xl font-extrabold text-[#14181F] uppercase mb-1">Starter Trainer Plan</h4>
                      <p className="text-xs text-neutral-500 font-medium mb-4">13 days weight training &amp; 13 cardio sessions</p>
                      <div className="text-3xl font-black text-[#14181F] mb-4">
                        ₹7,000 <span className="text-xs font-semibold text-neutral-500">/ package</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'gym',
                        type: 'gym_pt_13',
                        title: 'Personal Training (13 Sessions)',
                        subtitle: '13 Days Weight Training & 13 Cardio Sessions',
                        price: 7000,
                        priceDetails: '₹7,000 (13 sessions plan)'
                      })}
                      className="w-full py-3 bg-[#14181F] hover:bg-[#1E232C] text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Select 13-Day Plan
                    </button>
                  </div>

                  {/* PT Package 2 (20 Days) */}
                  <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow hover:border-[#2FD9C4] transition flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#2FD9C4] bg-[#2FD9C4]/10 px-3 py-1 rounded-full border border-[#2FD9C4]/30 inline-block mb-3">
                        20 Sessions
                      </span>
                      <h4 className="text-xl font-extrabold text-[#14181F] uppercase mb-1">Pro Trainer Plan</h4>
                      <p className="text-xs text-neutral-500 font-medium mb-4">20 days weight training &amp; 20 cardio sessions</p>
                      <div className="text-3xl font-black text-[#14181F] mb-4">
                        ₹9,000 <span className="text-xs font-semibold text-neutral-500">/ package</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'gym',
                        type: 'gym_pt_20',
                        title: 'Personal Training (20 Sessions)',
                        subtitle: '20 Days Weight Training & 20 Cardio Sessions',
                        price: 9000,
                        priceDetails: '₹9,000 (20 sessions plan)'
                      })}
                      className="w-full py-3 bg-[#14181F] hover:bg-[#1E232C] text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Select 20-Day Plan
                    </button>
                  </div>

                  {/* PT Package 3 (26 Days) */}
                  <div className="bg-white border-2 border-[#FF7A29] rounded-3xl p-6 shadow-xl flex flex-col justify-between relative overflow-hidden">
                    <div className="absolute top-3 right-3 bg-[#FF7A29] text-black text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full">
                      Best Value
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-3">
                        26 Sessions
                      </span>
                      <h4 className="text-xl font-extrabold text-[#14181F] uppercase mb-1">Elite Master Plan</h4>
                      <p className="text-xs text-neutral-500 font-medium mb-4">26 days weight training &amp; 26 cardio sessions</p>
                      <div className="text-3xl font-black text-[#FF7A29] mb-4">
                        ₹11,000 <span className="text-xs font-semibold text-neutral-500">/ package</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setServiceModal({
                        category: 'gym',
                        type: 'gym_pt_26',
                        title: 'Personal Training (26 Sessions)',
                        subtitle: '26 Days Weight Training & 26 Cardio Sessions',
                        price: 11000,
                        priceDetails: '₹11,000 (26 sessions plan)'
                      })}
                      className="w-full py-3 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer"
                    >
                      Select Elite 26-Day Plan
                    </button>
                  </div>

                </div>
              </div>

            </div>
          )}

          {/* 4. EVENTS SUB-TAB */}
          {bookingSubTab === 'events' && (
            <div className="space-y-8 animate-fade-scale">
              <div className="bg-[#14181F] text-white rounded-3xl p-8 cosmos-shadow-dark relative overflow-hidden">
                <div className="relative z-10 max-w-2xl">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/10 px-3.5 py-1 rounded-full border border-[#FF7A29]/30 inline-block mb-3">
                    Tournaments &amp; Corporate Booking
                  </span>
                  <h2 className="text-3xl font-extrabold uppercase tracking-tight text-white mb-2">
                    Host Your Sports Event at Cosmos
                  </h2>
                  <p className="text-neutral-300 text-sm font-normal leading-relaxed">
                    Reserve full turf/court facilities for corporate tournaments, school sports meets, birthday leagues, and team building competitions.
                  </p>
                </div>
              </div>

              <div className="bg-white border border-neutral-200 rounded-3xl p-8 cosmos-shadow max-w-3xl mx-auto">
                <h3 className="text-xl font-extrabold text-[#14181F] uppercase mb-6 pb-3 border-b border-neutral-100">
                  Event Inquiry &amp; Reservation Form
                </h3>
                <form 
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await fetch('/api/events/inquire', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(corporateForm)
                      });
                    } catch (err) {
                      console.error('Failed to submit event inquiry:', err);
                    }
                    setCorporateSuccess(true);
                    setTimeout(() => {
                      setCorporateSuccess(false);
                      setCorporateForm({ company: '', name: '', phone: '', date: '', type: 'Tournament & Team Building' });
                    }, 4000);
                  }} 
                  className="space-y-5"
                >
                  {corporateSuccess && (
                    <div className="p-4 border border-[#2FD9C4]/30 bg-[#2FD9C4]/10 text-[#2FD9C4] rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-[#2FD9C4] shrink-0" />
                      <span>Event inquiry submitted successfully! Our event coordinator will contact you shortly.</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider mb-2">Company / Organization Name</label>
                      <input 
                        type="text" 
                        required
                        value={corporateForm.company}
                        onChange={(e) => setCorporateForm({ ...corporateForm, company: e.target.value })}
                        placeholder="e.g. Kozhikode Strikers FC" 
                        className="w-full bg-neutral-50 border border-neutral-200 text-[#14181F] font-semibold p-3.5 text-xs rounded-xl focus:border-[#FF7A29] focus:outline-none transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider mb-2">Contact Person Name</label>
                      <input 
                        type="text" 
                        required
                        value={corporateForm.name}
                        onChange={(e) => setCorporateForm({ ...corporateForm, name: e.target.value })}
                        placeholder="Your Full Name" 
                        className="w-full bg-neutral-50 border border-neutral-200 text-[#14181F] font-semibold p-3.5 text-xs rounded-xl focus:border-[#FF7A29] focus:outline-none transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider mb-2">Phone Number</label>
                      <input 
                        type="tel" 
                        required
                        value={corporateForm.phone}
                        onChange={(e) => setCorporateForm({ ...corporateForm, phone: e.target.value })}
                        placeholder="+91 9876543210" 
                        className="w-full bg-neutral-50 border border-neutral-200 text-[#14181F] font-semibold p-3.5 text-xs rounded-xl focus:border-[#FF7A29] focus:outline-none transition"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider mb-2">Target Event Date</label>
                      <input 
                        type="date" 
                        required
                        value={corporateForm.date}
                        onChange={(e) => setCorporateForm({ ...corporateForm, date: e.target.value })}
                        className="w-full bg-neutral-50 border border-neutral-200 text-[#14181F] font-semibold p-3.5 text-xs rounded-xl focus:border-[#FF7A29] focus:outline-none transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider mb-2">Event Category</label>
                    <select
                      value={corporateForm.type}
                      onChange={(e) => setCorporateForm({ ...corporateForm, type: e.target.value })}
                      className="w-full bg-neutral-50 border border-neutral-200 text-[#14181F] font-semibold p-3.5 text-xs rounded-xl focus:border-[#FF7A29] focus:outline-none transition"
                    >
                      <option value="Tournament & Team Building">Corporate Tournament &amp; Team Building</option>
                      <option value="School & College Sports Day">School &amp; College Sports Meet</option>
                      <option value="Birthday League & Celebration">Birthday League &amp; Private Party</option>
                      <option value="Full Complex Facility Booking">Full Complex 4-in-1 Facility Reservation</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg cursor-pointer"
                  >
                    Submit Event Booking Inquiry
                  </button>
                </form>
              </div>
            </div>
          )}

        </main>
      )}

      {/* 3. PASSES TAB REDESIGN */}
      {currentTab === 'passes' && (
        <main className="flex-1 w-full flex flex-col px-4 sm:px-8 py-8 max-w-6xl mx-auto text-[#14181F]">
          {!user ? (
            <div className="bg-[#1E232C] border border-white/15 rounded-3xl p-8 sm:p-12 text-center text-white max-w-md mx-auto my-8 cosmos-shadow-dark animate-fade-scale">
              <div className="w-16 h-16 bg-[#FF7A29]/15 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-[#FF7A29]/30">
                <Lock className="w-8 h-8 text-[#FF7A29]" />
              </div>
              <h3 className="text-xl font-extrabold uppercase tracking-tight mb-2">Authentication Required</h3>
              <p className="text-xs text-neutral-400 font-medium mb-6 leading-relaxed">
                Please log in with your phone number to access your active turf bookings, badminton passes, and gym memberships.
              </p>
              <button
                onClick={() => setCurrentTab('profile')}
                className="w-full py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer shadow-lg active:scale-98"
              >
                Log In / Register
              </button>
            </div>
          ) : confirmedBooking ? (
            /* DIGITAL TICKET VOUCHER MODAL / VIEW */
            <div className="max-w-xl mx-auto w-full animate-fade-scale my-4">
              <div className="bg-white border border-neutral-200 rounded-3xl overflow-hidden cosmos-shadow relative text-[#14181F]">
                {/* Header Ticket Banner */}
                <div className="bg-[#14181F] text-white p-6 sm:p-8 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF7A29]/10 rounded-full blur-2xl pointer-events-none"></div>
                  <div className="flex justify-between items-start gap-4 mb-4">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/15 px-3 py-1 rounded-full border border-[#FF7A29]/30 inline-block mb-2">
                        Official Digital Pass
                      </span>
                      <h2 className="text-2xl font-black uppercase tracking-tight">Cosmos Sports City</h2>
                      <p className="text-xs text-[#2FD9C4] font-bold">Malaparamba, Kozhikode</p>
                    </div>
                    <img src="/cosmos-logo.png" alt="Cosmos Sports City" className="w-12 h-12 object-contain shrink-0" style={{ mixBlendMode: 'screen' }} />
                  </div>

                  <div className="flex justify-between items-end pt-4 border-t border-white/10 text-xs">
                    <div>
                      <span className="text-[10px] text-neutral-400 font-bold uppercase block">Pass Reference ID</span>
                      <span className="font-mono font-extrabold text-[#FF7A29] text-base">{confirmedBooking.id}</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase bg-[#2FD9C4]/20 text-[#2FD9C4] px-3 py-1 rounded-full border border-[#2FD9C4]/40">
                      Confirmed &amp; Active
                    </span>
                  </div>
                </div>

                {/* Perforated Stub Line */}
                <div className="relative h-6 bg-neutral-100 flex items-center justify-between px-4">
                  <div className="w-5 h-5 bg-neutral-100 rounded-full -ml-6 border-r border-neutral-300"></div>
                  <div className="flex-1 border-b-2 border-dashed border-neutral-300 mx-2"></div>
                  <div className="w-5 h-5 bg-neutral-100 rounded-full -mr-6 border-l border-neutral-300"></div>
                </div>

                {/* Ticket Details Body */}
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-5 space-y-4">
                    <div className="flex justify-between items-center pb-3 border-b border-neutral-200">
                      <div>
                        <span className="text-[10px] text-neutral-400 font-bold uppercase block">Service / Facility</span>
                        <span className="text-sm font-extrabold text-[#14181F] uppercase">{confirmedBooking.slot?.start_time?.includes(':') ? 'FIFA 7s Football Turf' : confirmedBooking.slot?.start_time}</span>
                      </div>
                      <ShieldCheck className="w-6 h-6 text-[#2FD9C4]" />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <span className="text-[10px] text-neutral-400 font-bold uppercase block">Booking Date</span>
                        <span className="text-xs font-bold text-[#14181F]">{formatDateDisplayLong(confirmedBooking.slot?.date || confirmedBooking.date)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-400 font-bold uppercase block">Time Slot / Duration</span>
                        <span className="text-xs font-bold text-[#FF7A29]">
                          {confirmedBooking.slot?.end_time === 'Pass Verified' ? 'Full Day Access' : `${formatTime12h(confirmedBooking.slot?.start_time)} - ${formatTime12h(confirmedBooking.slot?.end_time)}`}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-3 border-t border-neutral-200">
                      <div>
                        <span className="text-[10px] text-neutral-400 font-bold uppercase block">Pass Holder Name</span>
                        <span className="text-xs font-extrabold text-[#14181F] uppercase">{confirmedBooking.customer_name}</span>
                        <span className="text-[11px] text-neutral-500 block">{confirmedBooking.customer_phone}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-400 font-bold uppercase block">Total Amount</span>
                        <span className="text-lg font-black text-[#14181F]">₹{confirmedBooking.total_amount || confirmedBooking.advance_paid_amount}</span>
                      </div>
                    </div>
                  </div>

                  {/* Payment Breakdown Pill */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold">
                      <span className="text-[10px] text-emerald-600 font-extrabold uppercase block">Advance Paid Online</span>
                      <span>₹{confirmedBooking.advance_paid_amount}</span>
                    </div>
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 font-bold">
                      <span className="text-[10px] text-amber-700 font-extrabold uppercase block">Balance Due at Venue</span>
                      <span>₹{confirmedBooking.balance_amount}</span>
                    </div>
                  </div>

                  {/* QR Code Barcode Representation */}
                  <div className="bg-neutral-900 text-white rounded-2xl p-5 text-center space-y-3">
                    <div className="flex justify-center gap-1 opacity-80 h-10 items-center">
                      {[12,28,8,34,16,40,10,24,38,14,30,8,22,36,18,28,10,32,16,40,20,12,34,8,26].map((h, i) => (
                        <div key={i} className="w-1 bg-white rounded-full" style={{ height: `${h}px` }}></div>
                      ))}
                    </div>
                    <span className="font-mono text-xs tracking-widest text-neutral-400 block uppercase font-bold">
                      SCAN FOR ENTRY: {confirmedBooking.id}
                    </span>
                  </div>

                  <button
                    onClick={() => setConfirmedBooking(null)}
                    className="w-full py-4 bg-[#14181F] hover:bg-[#1E232C] text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer shadow-md"
                  >
                    &larr; Back To All Passes
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* MAIN PASSES VAULT VIEW */
            <div className="space-y-6 animate-fade-scale">
              {/* Header */}
              <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 cosmos-shadow-dark flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-2">
                    Digital Pass Vault
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight">My Passes &amp; Bookings</h2>
                  <p className="text-xs text-neutral-400 font-medium mt-1">
                    Manage active court reservations, gym memberships, and coaching passes for {user.name} ({user.phone})
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-extrabold text-[#2FD9C4] bg-[#2FD9C4]/10 px-4 py-2 rounded-xl border border-[#2FD9C4]/30">
                    {myBookings.length} Active {myBookings.length === 1 ? 'Pass' : 'Passes'}
                  </span>
                </div>
              </div>

              {/* Passes Cards Grid */}
              {myBookings.length === 0 ? (
                <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-12 text-center cosmos-shadow-dark space-y-4">
                  <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto border border-white/10">
                    <History className="w-8 h-8 text-neutral-400" />
                  </div>
                  <h3 className="text-xl font-black uppercase tracking-tight">No Active Passes Found</h3>
                  <p className="text-xs text-neutral-400 font-medium max-w-md mx-auto leading-relaxed">
                    You haven't booked any turf slots, badminton courts, or gym memberships yet. Select a service to get started!
                  </p>
                  <button
                    onClick={() => setCurrentTab('book')}
                    className="px-8 py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer shadow-lg inline-block"
                  >
                    Book Turf Slot Now
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {myBookings.map((b) => {
                    const isCancelled = b.booking_status === 'cancelled';
                    const isBadminton = b.slot?.start_time?.toLowerCase().includes('badminton') || b.slot?.end_time === 'Pass Verified';
                    const isGym = b.slot?.start_time?.toLowerCase().includes('gym') || b.slot?.start_time?.toLowerCase().includes('training');

                    return (
                      <div
                        key={b.id}
                        onClick={() => setConfirmedBooking(b)}
                        className={`bg-white border rounded-3xl p-6 sm:p-7 cosmos-shadow relative hover:shadow-2xl transition cursor-pointer group flex flex-col justify-between space-y-5 ${
                          isCancelled ? 'opacity-60 border-neutral-300 bg-neutral-50' : 'border-neutral-200 hover:border-[#FF7A29]'
                        }`}
                      >
                        {/* Top Category Badge & Pass ID */}
                        <div className="flex justify-between items-start gap-3">
                          <span className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full border ${
                            isBadminton ? 'bg-[#FF7A29]/10 text-[#FF7A29] border-[#FF7A29]/30' :
                            isGym ? 'bg-[#2FD9C4]/10 text-[#2FD9C4] border-[#2FD9C4]/30' :
                            'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                          }`}>
                            {isBadminton ? 'Badminton Arena' : isGym ? 'Cosmos Fitness Gym' : 'FIFA 7s Turf'}
                          </span>

                          <span className="font-mono text-xs font-bold text-neutral-400 group-hover:text-[#FF7A29] transition">
                            #{b.id.substring(0, 10)}
                          </span>
                        </div>

                        {/* Title & Service */}
                        <div>
                          <h3 className="text-xl font-extrabold text-[#14181F] uppercase tracking-tight group-hover:text-[#FF7A29] transition">
                            {b.slot?.start_time?.includes(':') ? `Turf Slot: ${formatTime12h(b.slot.start_time)} - ${formatTime12h(b.slot.end_time)}` : b.slot?.start_time || 'Sports Pass'}
                          </h3>
                          <p className="text-xs text-neutral-500 font-medium mt-1 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#FF7A29]" />
                            {formatDateDisplayLong(b.slot?.date || b.date)}
                          </p>
                        </div>

                        {/* Price & Details Bar */}
                        <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 flex justify-between items-center text-xs">
                          <div>
                            <span className="text-[10px] text-neutral-400 font-bold uppercase block">Paid Online</span>
                            <span className="font-extrabold text-emerald-600">₹{b.advance_paid_amount}</span>
                          </div>
                          {b.balance_amount > 0 && (
                            <div className="text-right">
                              <span className="text-[10px] text-neutral-400 font-bold uppercase block">Due at Venue</span>
                              <span className="font-extrabold text-amber-600">₹{b.balance_amount}</span>
                            </div>
                          )}
                          <div>
                            <span className="text-[10px] text-neutral-400 font-bold uppercase block">Total</span>
                            <span className="text-base font-black text-[#14181F]">₹{b.total_amount || b.advance_paid_amount}</span>
                          </div>
                        </div>

                        {/* Footer Action Bar */}
                        <div className="flex justify-between items-center pt-2 text-xs border-t border-neutral-100">
                          <span className="text-[11px] font-bold text-neutral-500 flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-neutral-400" />
                            {b.customer_name}
                          </span>
                          <span className="text-xs font-black uppercase text-[#FF7A29] group-hover:translate-x-1 transition flex items-center gap-1">
                            View Ticket Voucher
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* 4. PROFILE TAB */}
      {currentTab === 'profile' && (
        <main className="flex-1 w-full flex flex-col px-4 md:px-12 py-8 max-w-4xl mx-auto text-[#14181F]">
          {authLoading ? (
            <div className="flex-grow flex flex-col items-center justify-center py-20">
              <Loader2 className="w-10 h-10 animate-spin text-[#FF7A29] mb-3" />
              <p className="text-xs text-neutral-400 font-bold uppercase tracking-wider">Loading Player Profile...</p>
            </div>
          ) : !user ? (
            /* UNAUTHENTICATED OTP LOGIN CARD */
            <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-10 cosmos-shadow-dark my-4 animate-fade-scale">
              <div id="recaptcha-container"></div>
              
              <div className="text-center mb-8">
                <img src="/cosmos-logo.png" alt="Cosmos Sports City" className="w-14 h-14 object-contain mx-auto mb-3" style={{ mixBlendMode: 'screen' }} />
                <h3 className="text-2xl font-extrabold uppercase tracking-tight text-white">
                  {otpStep === 'phone' && 'Player Sign In'}
                  {otpStep === 'otp' && 'Enter Verification Code'}
                  {otpStep === 'register' && 'Complete Registration'}
                </h3>
                <p className="text-xs text-neutral-400 mt-1 font-medium">
                  {otpStep === 'phone' && 'Sign in with your phone number to manage court bookings & passes'}
                  {otpStep === 'otp' && `Enter the 6-digit OTP code sent to +91 ${phoneNumber}`}
                  {otpStep === 'register' && 'Enter your full name to set up your Cosmos Sports player account'}
                </p>
              </div>

              {authFormError && (
                <div className="border border-red-500/30 bg-red-500/10 p-4 rounded-xl text-red-400 text-xs font-bold flex items-center gap-2 mb-6">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{authFormError}</span>
                </div>
              )}

              {otpStep === 'phone' && (
                <form onSubmit={handleRequestOtp} className="space-y-5">
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-2">Phone Number</label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-neutral-400 text-xs font-bold">+91</span>
                      <input 
                        type="tel" 
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                        placeholder="9876543210" 
                        maxLength={10}
                        className="w-full bg-[#14181F] border border-white/15 text-white font-bold p-3.5 pl-12 text-xs rounded-xl focus:border-[#FF7A29] focus:ring-1 focus:ring-[#FF7A29] focus:outline-none transition"
                      />
                    </div>
                  </div>

                  <button 
                    type="submit" 
                    disabled={authFormLoading}
                    className="w-full bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold uppercase text-xs p-4 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-lg"
                  >
                    {authFormLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Sending OTP...
                      </>
                    ) : (
                      'Send OTP Verification Code'
                    )}
                  </button>
                  <p className="text-center text-[10px] text-neutral-400 font-medium mt-3">
                    For local testing, enter any phone number and use verification code <strong className="text-[#2FD9C4]">123456</strong>
                  </p>
                </form>
              )}

              {otpStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-5">
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-2">6-Digit Verification Code</label>
                    <input 
                      type="text" 
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456" 
                      maxLength={6}
                      className="w-full bg-[#14181F] border border-white/15 text-white font-black p-4 text-sm tracking-[0.75em] text-center rounded-xl focus:border-[#2FD9C4] focus:ring-1 focus:ring-[#2FD9C4] focus:outline-none transition"
                    />
                  </div>

                  <button 
                    type="submit" 
                    disabled={authFormLoading}
                    className="w-full bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black font-extrabold uppercase text-xs p-4 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-lg"
                  >
                    {authFormLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Verifying Code...
                      </>
                    ) : (
                      'Verify Code & Sign In'
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <button 
                      type="button"
                      onClick={() => {
                        setOtpStep('phone');
                        setAuthFormError('');
                      }}
                      className="text-xs text-neutral-400 hover:text-white underline font-medium"
                    >
                      ← Change Phone Number
                    </button>
                  </div>
                </form>
              )}

              {otpStep === 'register' && (
                <form onSubmit={handleRegisterAccount} className="space-y-5">
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider mb-2">Your Full Name</label>
                    <input 
                      type="text" 
                      required
                      value={userNameInput}
                      onChange={(e) => setUserNameInput(e.target.value)}
                      placeholder="e.g. John Doe" 
                      className="w-full bg-[#14181F] border border-white/15 text-white font-bold p-3.5 text-xs rounded-xl focus:border-[#FF7A29] focus:outline-none transition"
                    />
                  </div>

                  <button 
                    type="submit" 
                    disabled={authFormLoading}
                    className="w-full bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold uppercase text-xs p-4 rounded-xl flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-lg"
                  >
                    {authFormLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Completing Registration...
                      </>
                    ) : (
                      'Complete Profile Setup'
                    )}
                  </button>
                </form>
              )}

              <div className="pt-6 border-t border-white/10 flex justify-center mt-6">
                <button 
                  onClick={() => window.open('/admin', '_blank')}
                  className="text-xs font-bold uppercase tracking-wider text-neutral-400 hover:text-[#2FD9C4] transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Access Admin Management Desk
                </button>
              </div>
            </div>
          ) : profileSub === null ? (
            /* AUTHENTICATED USER PROFILE DASHBOARD */
            <div className="space-y-6 animate-fade-scale">
              
              {/* Profile Card Header */}
              <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 relative flex flex-col sm:flex-row items-center sm:items-start gap-5 cosmos-shadow-dark">
                <button
                  onClick={handleOpenProfileEdit}
                  className="absolute top-5 right-5 p-2 bg-[#14181F] border border-white/15 rounded-xl text-[#FF7A29] hover:bg-[#FF7A29] hover:text-black transition"
                  title="Edit Profile Info"
                >
                  <Settings className="w-4 h-4" />
                </button>

                <div className="w-16 h-16 rounded-2xl bg-[#FF7A29] flex items-center justify-center text-2xl font-black text-black shadow-lg">
                  {profile.name ? profile.name.charAt(0).toUpperCase() : 'P'}
                </div>

                <div className="flex-1 text-center sm:text-left min-w-0 pr-8">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#2FD9C4] bg-[#2FD9C4]/10 px-2.5 py-0.5 rounded-full border border-[#2FD9C4]/20 inline-block mb-1">
                    Verified Player
                  </span>
                  <h3 className="text-2xl font-extrabold text-white truncate uppercase tracking-tight">
                    {profile.name}
                  </h3>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 mt-2 text-xs text-neutral-300 font-medium">
                    {profile.phone && (
                      <span className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#FF7A29]" />
                        +91 {profile.phone}
                      </span>
                    )}
                    {profile.email && (
                      <span className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 text-[#2FD9C4]" />
                        {profile.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Stats Row */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white border border-neutral-200 rounded-3xl p-6 text-left cosmos-shadow">
                  <span className="text-xs uppercase font-bold text-neutral-500 tracking-wider block">Total Bookings</span>
                  <span className="block text-3xl font-black text-[#14181F] mt-1">{stats.total}</span>
                </div>
                <div className="bg-white border border-neutral-200 rounded-3xl p-6 text-left cosmos-shadow">
                  <span className="text-xs uppercase font-bold text-neutral-500 tracking-wider block">Upcoming Matches</span>
                  <span className="block text-3xl font-black text-[#FF7A29] mt-1">{stats.upcoming}</span>
                </div>
              </div>

              {/* Menu List - Section 1 */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow">
                <h4 className="text-xs font-bold text-[#FF7A29] uppercase tracking-widest mb-4">Bookings &amp; Tickets</h4>
                <div className="divide-y divide-neutral-100">
                  <button 
                    onClick={() => setCurrentTab('passes')}
                    className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#FF7A29] transition group"
                  >
                    <span className="text-xs font-extrabold text-[#14181F] group-hover:text-[#FF7A29] flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-[#FF7A29]" />
                      My Bookings &amp; Slot Tickets
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>

              {/* Menu List - Section 2 */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow">
                <h4 className="text-xs font-bold text-[#2FD9C4] uppercase tracking-widest mb-4">Support &amp; Settings</h4>
                <div className="divide-y divide-neutral-100">
                  <button 
                    onClick={() => setProfileSub('settings')}
                    className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#FF7A29] transition group"
                  >
                    <span className="text-xs font-extrabold text-[#14181F] group-hover:text-[#FF7A29] flex items-center gap-2.5">
                      <Settings className="w-4 h-4 text-[#2FD9C4]" />
                      Preferences &amp; Language
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button 
                    onClick={() => setProfileSub('help')}
                    className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#FF7A29] transition group"
                  >
                    <span className="text-xs font-extrabold text-[#14181F] group-hover:text-[#FF7A29] flex items-center gap-2.5">
                      <HelpCircle className="w-4 h-4 text-[#2FD9C4]" />
                      Help &amp; Support Desk
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button 
                    onClick={() => setProfileSub('faq')}
                    className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#FF7A29] transition group"
                  >
                    <span className="text-xs font-extrabold text-[#14181F] group-hover:text-[#FF7A29] flex items-center gap-2.5">
                      <MessageSquare className="w-4 h-4 text-[#2FD9C4]" />
                      FAQ &amp; Venue Policies
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>

              {/* Menu List - Section 3 */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 cosmos-shadow">
                <h4 className="text-xs font-bold text-neutral-500 uppercase tracking-widest mb-4">Player Community</h4>
                <div className="divide-y divide-neutral-100">
                  <button 
                    onClick={() => setProfileSub('invite')}
                    className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#FF7A29] transition group"
                  >
                    <span className="text-xs font-extrabold text-[#14181F] group-hover:text-[#FF7A29] flex items-center gap-2.5">
                      <Share2 className="w-4 h-4 text-[#FF7A29]" />
                      Invite a Teammate
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button 
                    onClick={() => setProfileSub('rate')}
                    className="w-full py-3.5 flex items-center justify-between text-left hover:text-[#FF7A29] transition group"
                  >
                    <span className="text-xs font-extrabold text-[#14181F] group-hover:text-[#FF7A29] flex items-center gap-2.5">
                      <Star className="w-4 h-4 text-[#FF7A29]" />
                      Rate Our Application
                    </span>
                    <ChevronRight className="w-4 h-4 text-neutral-400 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>

              {/* Sign Out Button */}
              <div className="pt-2">
                <button 
                  onClick={handleSignOut}
                  className="w-full bg-[#1E232C] hover:bg-red-600 text-white font-extrabold text-xs uppercase tracking-wider py-4 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
                >
                  <XCircle className="w-4 h-4 text-red-400" />
                  Sign Out of Player Profile
                </button>
              </div>

              {/* Admin Dashboard Button */}
              <div className="pt-2">
                <button 
                  onClick={() => window.location.href = '/admin'}
                  className="w-full bg-[#1E232C] hover:bg-teal-600 text-white font-extrabold text-xs uppercase tracking-wider py-4 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer shadow-md border border-[#2FD9C4]/20"
                >
                  <Settings className="w-4 h-4 text-[#2FD9C4]" />
                  Open Admin Dashboard
                </button>
              </div>

            </div>
          ) : null}

          {/* B. PROFILE EDIT SUB-SCREEN */}
          {profileSub === 'edit' && (
            <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 cosmos-shadow-dark animate-fade-scale">
              <button 
                onClick={() => setProfileSub(null)}
                className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-6 flex items-center gap-1 hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Profile Dashboard
              </button>

              <h3 className="text-2xl font-extrabold uppercase text-white mb-6">Edit Profile Details</h3>

              <form onSubmit={handleProfileSave} className="space-y-5">
                <div>
                  <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">
                    Player Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FF7A29] transition"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">
                    Email Address <span className="text-[10px] text-neutral-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FF7A29] transition"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider block mb-2">
                    Phone Number (Verified)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={profile.phone}
                    className="w-full bg-[#14181F]/50 border border-white/5 rounded-xl p-3.5 text-xs text-neutral-500 cursor-not-allowed select-none"
                  />
                  <span className="text-[10px] text-neutral-500 block mt-1">Phone number is locked (linked to OTP login profile).</span>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setProfileSub(null)}
                    className="flex-1 py-3.5 border border-white/15 text-neutral-300 hover:text-white font-bold text-xs uppercase tracking-wider rounded-xl transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3.5 bg-[#FF7A29] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-[#ff8a42] transition shadow-lg"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* C. FAQ SUB-SCREEN */}
          {profileSub === 'faq' && (
            <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 cosmos-shadow-dark animate-fade-scale">
              <button 
                onClick={() => setProfileSub(null)}
                className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-6 flex items-center gap-1 hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Profile Dashboard
              </button>

              <h3 className="text-2xl font-extrabold uppercase text-white mb-2">Frequently Asked Questions</h3>
              <p className="text-xs text-neutral-400 mb-6">Cosmos Sports City venue policies &amp; court rules</p>

              <div className="space-y-4">
                {[
                  {
                    q: "What is the booking cancellation policy?",
                    a: "All turf bookings are final. Advance payments lock your court time and are non-refundable once confirmed."
                  },
                  {
                    q: "What payment methods do you accept?",
                    a: "We accept all major UPI apps (GPay, PhonePe, Paytm), net banking, and cash/card at the Favrolls Cafe counter."
                  },
                  {
                    q: "Is the football turf open during rain?",
                    a: "Yes! Our FIFA-grade turf features an advanced sub-surface drainage system and stays fully playable during rainfall."
                  }
                ].map((item, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={idx} className="border border-white/10 rounded-2xl bg-[#14181F] overflow-hidden">
                      <button
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="w-full p-4 flex justify-between items-center text-left text-xs font-bold text-white hover:text-[#FF7A29] transition"
                      >
                        <span>{item.q}</span>
                        <ChevronRight className={`w-4 h-4 text-neutral-400 transition-transform ${isOpen ? 'rotate-90 text-[#FF7A29]' : ''}`} />
                      </button>
                      {isOpen && (
                        <div className="p-4 pt-0 text-xs leading-relaxed text-neutral-300 border-t border-white/5">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* D. HELP & SUPPORT SUB-SCREEN */}
          {profileSub === 'help' && (
            <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 cosmos-shadow-dark animate-fade-scale">
              <button 
                onClick={() => setProfileSub(null)}
                className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-6 flex items-center gap-1 hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Profile Dashboard
              </button>

              <h3 className="text-2xl font-extrabold uppercase text-white mb-2">Help &amp; Support Desk</h3>
              <p className="text-xs text-neutral-400 mb-6">Contact Cosmos Sports City counter management directly</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <a
                  href="https://wa.me/919876543210?text=Hello%20Cosmos%20Sports%20City%20support"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-5 border border-white/15 rounded-2xl bg-[#14181F] text-center flex flex-col items-center hover:border-[#2FD9C4] transition group"
                >
                  <MessageSquare className="w-7 h-7 text-[#2FD9C4] mb-2 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-bold uppercase tracking-wider text-white">WhatsApp Helpline</span>
                  <span className="text-[10px] text-neutral-400 mt-1">Instant Response Desk</span>
                </a>
                <a
                  href="tel:+919876543210"
                  className="p-5 border border-white/15 rounded-2xl bg-[#14181F] text-center flex flex-col items-center hover:border-[#FF7A29] transition group"
                >
                  <Phone className="w-7 h-7 text-[#FF7A29] mb-2 group-hover:scale-110 transition-transform" />
                  <span className="text-xs font-bold uppercase tracking-wider text-white">Call Counter</span>
                  <span className="text-[10px] text-neutral-400 mt-1">Direct Venue Line</span>
                </a>
              </div>

              <div className="border border-white/10 rounded-2xl p-6 bg-[#14181F]">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Send a Support Ticket</h4>
                {supportSuccess && (
                  <div className="p-4 mb-4 border border-[#2FD9C4]/30 bg-[#2FD9C4]/10 rounded-xl text-xs text-[#2FD9C4] font-bold">
                    {supportSuccess}
                  </div>
                )}
                <form onSubmit={handleSupportSubmit} className="space-y-4">
                  <div>
                    <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">
                      Message
                    </label>
                    <textarea
                      required
                      rows="4"
                      value={supportMessage}
                      onChange={(e) => setSupportMessage(e.target.value)}
                      placeholder="Type your question or issue here..."
                      className="w-full bg-[#1E232C] border border-white/15 rounded-xl p-3.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#2FD9C4] transition"
                    ></textarea>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-3.5 bg-[#2FD9C4] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-[#4fe5d3] transition shadow-lg"
                  >
                    Submit Support Ticket
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* E. SETTINGS SUB-SCREEN */}
          {profileSub === 'settings' && (
            <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 cosmos-shadow-dark animate-fade-scale">
              <button 
                onClick={() => setProfileSub(null)}
                className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-6 flex items-center gap-1 hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Profile Dashboard
              </button>

              <h3 className="text-2xl font-extrabold uppercase text-white mb-6">App Preferences</h3>

              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-bold text-[#FF7A29] uppercase tracking-wider mb-3">Notification Preferences</h4>
                  <div className="border border-white/10 rounded-2xl bg-[#14181F] divide-y divide-white/5 p-2">
                    <div className="p-3.5 flex justify-between items-center">
                      <div>
                        <span className="text-xs font-bold text-white block">SMS Notifications</span>
                        <span className="text-[10px] text-neutral-400">Receive booking confirmations via SMS</span>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={settingsSMS} 
                        onChange={() => updateUserSettings({ settings_sms: !settingsSMS })}
                        className="w-4 h-4 accent-[#FF7A29] cursor-pointer"
                      />
                    </div>
                    <div className="p-3.5 flex justify-between items-center">
                      <div>
                        <span className="text-xs font-bold text-white block">WhatsApp Vouchers</span>
                        <span className="text-[10px] text-neutral-400">Send tickets directly to WhatsApp</span>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={settingsWA} 
                        onChange={() => updateUserSettings({ settings_wa: !settingsWA })}
                        className="w-4 h-4 accent-[#FF7A29] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#2FD9C4] uppercase tracking-wider block mb-2">
                    Application Language
                  </label>
                  <select
                    value={settingsLang}
                    onChange={(e) => updateUserSettings({ settings_lang: e.target.value })}
                    className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#2FD9C4]"
                  >
                    <option value="english">English</option>
                    <option value="malayalam">മലയാളം (Malayalam)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* G. INVITE A FRIEND */}
          {profileSub === 'invite' && (
            <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 cosmos-shadow-dark animate-fade-scale text-center">
              <button 
                onClick={() => setProfileSub(null)}
                className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-6 flex items-center gap-1 hover:text-white text-left"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Profile Dashboard
              </button>

              <div className="max-w-md mx-auto py-4">
                <div className="w-14 h-14 rounded-2xl bg-[#FF7A29]/10 border border-[#FF7A29]/30 text-[#FF7A29] flex items-center justify-center mx-auto mb-4">
                  <Share2 className="w-7 h-7" />
                </div>
                <h3 className="text-2xl font-extrabold uppercase text-white mb-2">Invite Teammates</h3>
                <p className="text-xs text-neutral-400 mb-6">
                  Share the Cosmos Sports City booking link with your match group.
                </p>

                <div className="w-full bg-[#14181F] border border-white/15 p-4 rounded-2xl text-xs font-mono text-neutral-300 text-left select-all mb-5 break-all">
                  Hey! Book our next football or badminton match at Cosmos Sports City here: http://localhost:5173/
                </div>

                <button
                  onClick={handleInviteCopy}
                  className="w-full py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg"
                >
                  {inviteCopied ? 'Link Copied to Clipboard!' : 'Copy Invitation Link'}
                </button>
              </div>
            </div>
          )}

          {/* H. RATE OUR APP */}
          {profileSub === 'rate' && (
            <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 cosmos-shadow-dark animate-fade-scale text-center">
              <button 
                onClick={() => setProfileSub(null)}
                className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-6 flex items-center gap-1 hover:text-white text-left"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Profile Dashboard
              </button>

              <div className="max-w-md mx-auto py-4">
                <h3 className="text-2xl font-extrabold uppercase text-white mb-2">Rate Your Experience</h3>
                <p className="text-xs text-neutral-400 mb-6">Your feedback helps us continuously elevate our venue &amp; booking app.</p>

                {ratingSubmitted ? (
                  <div className="py-8 bg-[#14181F] border border-white/10 rounded-2xl">
                    <CheckCircle2 className="w-12 h-12 text-[#2FD9C4] mx-auto mb-3" />
                    <h4 className="text-lg font-bold text-white uppercase mb-1">Thank You!</h4>
                    <p className="text-xs text-neutral-400">Your feedback has been submitted successfully.</p>
                  </div>
                ) : (
                  <form onSubmit={handleRatingSubmit} className="space-y-6 bg-[#14181F] border border-white/10 p-6 rounded-2xl text-left">
                    <div>
                      <label className="text-xs font-bold text-neutral-300 uppercase tracking-wider block mb-3 text-center">
                        Select Star Rating
                      </label>
                      <div className="flex justify-center gap-3">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setUserRating(star)}
                            className={`p-2 rounded-xl border transition-all ${
                              userRating >= star
                                ? 'bg-[#FF7A29]/20 border-[#FF7A29] text-[#FF7A29] scale-110'
                                : 'bg-[#1E232C] border-white/10 text-neutral-500'
                            }`}
                          >
                            <Star className="w-6 h-6 fill-current" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">
                        Comments or Suggestions
                      </label>
                      <textarea
                        rows="3"
                        value={ratingFeedback}
                        onChange={(e) => setRatingFeedback(e.target.value)}
                        placeholder="Tell us what you liked or how we can improve..."
                        className="w-full bg-[#1E232C] border border-white/15 rounded-xl p-3.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FF7A29] transition"
                      ></textarea>
                    </div>

                    <button
                      type="submit"
                      disabled={userRating === 0}
                      className="w-full py-3.5 bg-[#FF7A29] hover:bg-[#ff8a42] disabled:opacity-50 text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg"
                    >
                      Submit Application Rating
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </main>
      )}



      {/* --- PHOTO LIGHTBOX PORTAL OVERLAY --- */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-6 animate-in fade-in duration-200">
          <div className="flex justify-between items-center w-full max-w-md mx-auto">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#22c55e]">
              Image {lightboxIndex + 1} of {galleryImages.length}
            </span>
            <button 
              onClick={() => setLightboxOpen(false)}
              className="p-2 border border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-600 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex-grow flex items-center justify-center w-full max-w-md mx-auto">
            <button
              onClick={handleLightboxPrev}
              className="absolute left-0 p-3 bg-neutral-950/80 border border-neutral-900 text-neutral-400 hover:text-white rounded-none hover:border-neutral-700 transition z-10"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <img 
              src={galleryImages[lightboxIndex].src} 
              alt={galleryImages[lightboxIndex].caption} 
              className="max-w-full max-h-[60vh] object-contain border border-neutral-900"
            />

            <button
              onClick={handleLightboxNext}
              className="absolute right-0 p-3 bg-neutral-950/80 border border-neutral-900 text-neutral-400 hover:text-white rounded-none hover:border-neutral-700 transition z-10"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="text-center w-full max-w-md mx-auto pb-4">
            <p className="text-xs font-bold text-white uppercase tracking-wider">
              {galleryImages[lightboxIndex].caption}
            </p>
            <span className="text-[9px] text-neutral-600 uppercase tracking-widest font-bold mt-1 block">
              Golden Arm Turf • Alakode
            </span>
          </div>
        </div>
      )}

      {/* BOOKING MODAL (BOTTOM DRAWER) */}
      {selectedSlot && (holdData ? holdTimeLeft > 0 : true) && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0" onClick={handleCloseBooking}></div>

          <div className="w-full sm:max-w-md bg-[#0F1318] border-t sm:border border-white/10 sm:rounded-3xl relative z-10 overflow-hidden shadow-[0_-8px_60px_rgba(0,0,0,0.8)] sm:shadow-[0_0_80px_rgba(0,0,0,0.9)] animate-in slide-in-from-bottom duration-300">

            {/* Gradient accent top bar */}
            <div className="h-1 w-full bg-gradient-to-r from-[#22c55e] via-[#2FD9C4] to-[#22c55e]" />

            <div className="p-6">
              {/* Header */}
              <div className="mb-5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#22c55e]">
                    ⚽ Slot Reservation
                  </span>
                  <button onClick={handleCloseBooking} className="text-neutral-500 hover:text-white transition p-1 rounded-full hover:bg-white/10">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {formatTime12h(selectedSlot.start_time)}
                  <span className="text-neutral-500 mx-2 font-light">→</span>
                  {formatTime12h(selectedSlot.end_time)}
                </h3>
                <p className="text-xs text-neutral-400 mt-1 font-semibold">
                  📅 {formatDateDisplayShort(selectedSlot.date)} • FIFA-Grade Turf · Cosmos Sports City
                </p>
              </div>

              {bookingError && (
                <div className="p-3 mb-4 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-400 font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> {bookingError}
                </div>
              )}

              {bookingLoading && !holdData ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="w-12 h-12 rounded-full border-2 border-[#22c55e]/30 border-t-[#22c55e] animate-spin mb-4" />
                  <p className="text-xs text-neutral-400 uppercase tracking-widest font-bold">Reserving your slot...</p>
                </div>
              ) : holdData ? (
                <form onSubmit={handleBookingSubmit} className="space-y-4">

                  {/* Timer Badge */}
                  <div className="flex items-center justify-between bg-amber-500/10 border border-amber-500/25 rounded-2xl px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">Slot Held For Payment</span>
                    </div>
                    <span className="font-mono text-sm font-black text-amber-300 bg-amber-500/20 px-3 py-1 rounded-lg">
                      {Math.floor(holdTimeLeft / 60)}:{(holdTimeLeft % 60).toString().padStart(2, '0')}
                    </span>
                  </div>

                  {/* Player Info */}
                  <div className="bg-white/5 border border-white/8 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest mb-1">Player</p>
                      <p className="text-sm font-black text-white uppercase">{user?.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest mb-1">Phone</p>
                      <p className="text-sm font-bold text-neutral-300">+91 {user?.phone}</p>
                    </div>
                  </div>

                  {/* Payment Breakdown */}
                  <div className="bg-white/5 border border-white/8 rounded-2xl overflow-hidden">
                    <div className="flex justify-between items-center px-4 py-3">
                      <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Total Slot Price</span>
                      <span className="font-bold text-white text-sm">₹{holdData.totalAmount}</span>
                    </div>

                    {/* Perforated divider */}
                    <div className="flex items-center gap-1 px-4">
                      {Array.from({ length: 30 }).map((_, i) => (
                        <div key={i} className="flex-1 h-px bg-white/10" />
                      ))}
                    </div>

                    <div className="flex justify-between items-center px-4 py-3">
                      <div>
                        <span className="text-[10px] font-black text-[#22c55e] uppercase tracking-wider block">Advance Due Now</span>
                        <span className="text-[9px] text-neutral-500 font-semibold">{holdData.advancePct}% online payment</span>
                      </div>
                      <span className="font-black text-[#22c55e] text-xl">₹{holdData.advanceAmount}</span>
                    </div>

                    <div className="flex items-center gap-1 px-4">
                      {Array.from({ length: 30 }).map((_, i) => (
                        <div key={i} className="flex-1 h-px bg-white/10" />
                      ))}
                    </div>

                    <div className="flex justify-between items-center px-4 py-3">
                      <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">Balance at Venue</span>
                      <span className="font-bold text-neutral-300 text-sm">₹{holdData.balanceAmount}</span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleCloseBooking}
                      className="flex-1 py-3.5 rounded-2xl border border-white/10 text-neutral-400 hover:text-white hover:border-white/25 font-bold text-xs uppercase tracking-wider transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={bookingLoading || holdTimeLeft <= 0}
                      className="flex-[2] py-3.5 rounded-2xl bg-gradient-to-r from-[#22c55e] to-[#16a34a] hover:from-[#16a34a] hover:to-[#15803d] disabled:opacity-40 text-black font-extrabold text-xs uppercase tracking-wider shadow-[0_4px_20px_rgba(34,197,94,0.35)] transition flex items-center justify-center gap-2"
                    >
                      {bookingLoading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Processing...
                        </>
                      ) : (
                        <>Pay Advance ₹{holdData.advanceAmount} →</>
                      )}
                    </button>
                  </div>

                  <p className="text-[9px] text-neutral-600 text-center font-medium pt-1">
                    🔒 Secure payment · Balance ₹{holdData.balanceAmount} paid at Cosmos Sports City
                  </p>
                </form>
              ) : (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={handleCloseBooking}
                    className="w-full py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-bold text-xs uppercase tracking-wider transition"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}


      {/* MEMBERSHIP INQUIRY MODAL */}
      {membershipModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 max-w-md w-full cosmos-shadow-dark relative animate-fade-scale">
            <button
              onClick={() => { setMembershipModalOpen(false); setMembershipSuccess(false); }}
              className="absolute top-5 right-5 text-neutral-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            {membershipSuccess ? (
              <div className="text-center py-6">
                <CheckCircle2 className="w-12 h-12 text-[#2FD9C4] mx-auto mb-3" />
                <h3 className="text-xl font-bold uppercase tracking-tight mb-2">Inquiry Submitted!</h3>
                <p className="text-xs text-neutral-300 mb-6">
                  Thank you, {membershipForm.name || 'Member'}! Our Cosmos Sports City membership team will call you at {membershipForm.phone} shortly with pass details.
                </p>
                <button
                  onClick={() => { setMembershipModalOpen(false); setMembershipSuccess(false); }}
                  className="w-full py-3 bg-[#FF7A29] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-[#ff8a42] transition"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); setMembershipSuccess(true); }}>
                <span className="text-[10px] font-extrabold text-[#FF7A29] uppercase tracking-widest block mb-1">
                  Cosmos Sports Club
                </span>
                <h3 className="text-2xl font-extrabold uppercase tracking-tight text-white mb-2">
                  Inquire About Memberships
                </h3>
                <p className="text-xs text-neutral-400 mb-5">
                  Get monthly access passes for Gym, Badminton, or Football Turf.
                </p>

                <div className="space-y-4 text-left mb-6">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                      Your Full Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Rahul Nair"
                      value={membershipForm.name}
                      onChange={(e) => setMembershipForm({ ...membershipForm, name: e.target.value })}
                      className="w-full bg-[#14181F] border border-white/15 focus:border-[#FF7A29] focus:ring-1 focus:ring-[#FF7A29] text-white text-xs rounded-xl px-4 py-3 outline-none transition"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={membershipForm.phone}
                      onChange={(e) => setMembershipForm({ ...membershipForm, phone: e.target.value })}
                      className="w-full bg-[#14181F] border border-white/15 focus:border-[#FF7A29] focus:ring-1 focus:ring-[#FF7A29] text-white text-xs rounded-xl px-4 py-3 outline-none transition"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                      Interested Pass Program
                    </label>
                    <select
                      value={membershipForm.plan}
                      onChange={(e) => setMembershipForm({ ...membershipForm, plan: e.target.value })}
                      className="w-full bg-[#14181F] border border-white/15 focus:border-[#FF7A29] text-white text-xs rounded-xl px-4 py-3 outline-none transition"
                    >
                      <option value="Badminton Monthly Membership (₹1,000/mo)">Badminton Monthly Membership — ₹1,000 / mo</option>
                      <option value="Cosmos Gym Monthly Membership (₹1,500/mo)">Cosmos Fitness Gym Pass — ₹1,500 / mo</option>
                      <option value="Gym + Badminton Combo Pass (₹2,000/mo)">Gym + Badminton Super Combo Pass — ₹2,000 / mo (Save ₹500)</option>
                      <option value="All-Access Pass (Gym + Badminton + Turf)">All-Access Club Pass (Gym + Courts + Turf)</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg"
                >
                  Submit Inquiry
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* CORPORATE EVENTS MODAL */}
      {corporateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1E232C] text-white border border-white/15 rounded-3xl p-6 sm:p-8 max-w-md w-full cosmos-shadow-dark relative animate-fade-scale">
            <button
              onClick={() => { setCorporateModalOpen(false); setCorporateSuccess(false); }}
              className="absolute top-5 right-5 text-neutral-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            {corporateSuccess ? (
              <div className="text-center py-6">
                <CheckCircle2 className="w-12 h-12 text-[#2FD9C4] mx-auto mb-3" />
                <h3 className="text-xl font-bold uppercase tracking-tight mb-2">Corporate Request Received!</h3>
                <p className="text-xs text-neutral-300 mb-6">
                  Thank you! Our events manager will contact {corporateForm.company || 'your organization'} at {corporateForm.phone} to customize your sports day package.
                </p>
                <button
                  onClick={() => { setCorporateModalOpen(false); setCorporateSuccess(false); }}
                  className="w-full py-3 bg-[#2FD9C4] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-[#4fe5d3] transition"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); setCorporateSuccess(true); }}>
                <span className="text-[10px] font-extrabold text-[#2FD9C4] uppercase tracking-widest block mb-1">
                  Tournaments &amp; Events
                </span>
                <h3 className="text-2xl font-extrabold uppercase tracking-tight text-white mb-2">
                  Host A Corporate Event
                </h3>
                <p className="text-xs text-neutral-400 mb-5">
                  Book full venue access, referee staff, and Favrolls Cafe catering.
                </p>

                <div className="space-y-4 text-left mb-6">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                      Company / Group Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Kozhikode Tech League"
                      value={corporateForm.company}
                      onChange={(e) => setCorporateForm({ ...corporateForm, company: e.target.value })}
                      className="w-full bg-[#14181F] border border-white/15 focus:border-[#2FD9C4] text-white text-xs rounded-xl px-4 py-3 outline-none transition"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                      Contact Person &amp; Phone
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={corporateForm.phone}
                      onChange={(e) => setCorporateForm({ ...corporateForm, phone: e.target.value })}
                      className="w-full bg-[#14181F] border border-white/15 focus:border-[#2FD9C4] text-white text-xs rounded-xl px-4 py-3 outline-none transition"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                      Target Event Date
                    </label>
                    <input
                      type="date"
                      required
                      value={corporateForm.date}
                      onChange={(e) => setCorporateForm({ ...corporateForm, date: e.target.value })}
                      className="w-full bg-[#14181F] border border-white/15 focus:border-[#2FD9C4] text-white text-xs rounded-xl px-4 py-3 outline-none transition"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg"
                >
                  Send Corporate Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MULTI-COLUMN DARK FOOTER */}
      <footer className="w-full bg-[#14181F] text-white border-t border-white/10 pt-16 pb-12 px-6 md:px-16 mt-auto">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
          
          {/* Col 1: Brand & Badge */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img src="/cosmos-logo.png" alt="Cosmos Sports City" className="w-10 h-10 object-contain" style={{ mixBlendMode: 'screen' }} />
              <span className="font-extrabold text-base tracking-tight text-white uppercase">
                Cosmos Sports City
              </span>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed font-normal">
              Kerala's first multi-court sports venue in Malaparamba, Kozhikode. Part of Cosmos Sports Group established in 1990.
            </p>
            <div className="inline-flex items-center gap-2 bg-[#1E232C] border border-white/15 px-3 py-1 rounded-full text-xs text-neutral-300 font-semibold">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>4.2★ (523 Google Reviews)</span>
            </div>
          </div>

          {/* Col 2: Facilities */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#FF7A29] mb-4">Venue Facilities</h4>
            <ul className="space-y-2.5 text-xs text-neutral-400 font-medium">
              <li>• FIFA-Grade Football Turf</li>
              <li>• Wooden &amp; Synthetic Badminton Courts</li>
              <li>• Cosmos Fitness Gym Center</li>
              <li>• Favrolls Cafe &amp; Refreshment Hub</li>
              <li>• Changing Rooms &amp; Hot Showers</li>
            </ul>
          </div>

          {/* Col 3: Location & Hours */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-[#2FD9C4] mb-4">Location &amp; Hours</h4>
            <div className="space-y-2.5 text-xs text-neutral-400 font-medium">
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#2FD9C4] flex-shrink-0 mt-0.5" />
                Malaparamba Junction, Kozhikode, Kerala 673009
              </p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FF7A29] flex-shrink-0" />
                Open 24 Hours • 7 Days a Week
              </p>
              <p className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                +91 98765 43210
              </p>
            </div>
          </div>

          {/* Col 4: Quick Actions */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-widest text-white mb-4">Quick Links</h4>
            <div className="flex flex-col gap-2.5 text-xs">
              <button onClick={() => setCurrentTab('book')} className="text-left text-neutral-400 hover:text-[#FF7A29] transition font-medium">
                → Book Football Turf Slot
              </button>
              <button onClick={() => setMembershipModalOpen(true)} className="text-left text-neutral-400 hover:text-[#2FD9C4] transition font-medium">
                → Ask About Memberships
              </button>
              <button onClick={() => setCorporateModalOpen(true)} className="text-left text-neutral-400 hover:text-white transition font-medium">
                → Corporate Event Inquiries
              </button>
              <a href="/admin" className="text-left text-neutral-500 hover:text-[#2FD9C4] transition font-semibold">
                → Admin Management Desk
              </a>
            </div>
          </div>

        </div>

        <div className="max-w-7xl mx-auto pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-[11px] text-neutral-500 font-medium">
          <p>© 2026 Cosmos Sports City. All rights reserved.</p>
          <p>Cosmos Sports Group — Kozhikode &amp; Dubai / UAE (Est. 1990)</p>
        </div>
      </footer>

      {/* BADMINTON & GYM SERVICE BOOKING MODAL */}
      {serviceModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-8 max-w-lg w-full cosmos-shadow relative text-[#14181F]">
            <button
              onClick={() => {
                setServiceModal(null);
                setServiceBookingSuccess(null);
              }}
              className="absolute top-5 right-5 text-neutral-400 hover:text-black transition cursor-pointer p-1"
            >
              <X className="w-6 h-6" />
            </button>

            {serviceBookingSuccess ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-16 h-16 bg-[#2FD9C4]/15 rounded-full flex items-center justify-center mx-auto border border-[#2FD9C4]/40">
                  <CheckCircle2 className="w-10 h-10 text-[#2FD9C4]" />
                </div>
                <h3 className="text-2xl font-black uppercase text-[#14181F] tracking-tight">Booking Confirmed!</h3>
                <p className="text-xs text-neutral-500 font-medium">Your pass has been generated and added to your profile.</p>

                <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-5 text-left space-y-2 text-xs">
                  <div className="flex justify-between font-bold border-b border-neutral-200 pb-2">
                    <span className="text-neutral-500 uppercase">Pass ID:</span>
                    <span className="text-[#FF7A29] font-mono">{serviceBookingSuccess.id}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="text-neutral-500 uppercase">Service:</span>
                    <span>{serviceBookingSuccess.title}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="text-neutral-500 uppercase">Customer:</span>
                    <span>{serviceBookingSuccess.customer_name} ({serviceBookingSuccess.customer_phone})</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span className="text-neutral-500 uppercase">Valid Date:</span>
                    <span>{serviceBookingSuccess.date}</span>
                  </div>
                  <div className="flex justify-between font-bold pt-2 border-t border-neutral-200 text-sm text-[#14181F]">
                    <span>Total Amount Paid:</span>
                    <span className="font-extrabold text-[#2FD9C4]">₹{serviceBookingSuccess.price}</span>
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => {
                      setServiceModal(null);
                      setServiceBookingSuccess(null);
                      setCurrentTab('passes');
                    }}
                    className="flex-1 py-3.5 bg-[#FF7A29] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-[#ff8a42] transition cursor-pointer shadow-md"
                  >
                    View Passes
                  </button>
                  <button
                    onClick={() => {
                      setServiceModal(null);
                      setServiceBookingSuccess(null);
                    }}
                    className="px-5 py-3.5 bg-neutral-100 text-neutral-700 font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-neutral-200 transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleServiceBookingSubmit} className="space-y-5">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#FF7A29] bg-[#FF7A29]/10 px-3 py-1 rounded-full border border-[#FF7A29]/20 inline-block mb-2">
                    {serviceModal.category === 'badminton' ? 'Badminton Arena' : 'Cosmos Fitness Gym'}
                  </span>
                  <h3 className="text-2xl font-extrabold uppercase text-[#14181F] tracking-tight">{serviceModal.title}</h3>
                  <p className="text-xs text-neutral-500 font-medium">{serviceModal.subtitle}</p>
                </div>

                <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] text-neutral-400 font-bold uppercase block">Rate / Plan</span>
                    <span className="text-xs font-bold text-neutral-700">{serviceModal.priceDetails}</span>
                  </div>
                  <span className="text-2xl font-black text-[#FF7A29]">₹{serviceModal.price}</span>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider mb-1.5">Full Name</label>
                    <input
                      type="text"
                      required
                      value={serviceForm.name}
                      onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                      placeholder="Enter player/member name"
                      className="w-full bg-neutral-50 border border-neutral-200 p-3.5 rounded-xl text-xs font-bold text-[#14181F] focus:border-[#FF7A29] focus:outline-none transition"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider mb-1.5">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={serviceForm.phone}
                      onChange={(e) => setServiceForm({ ...serviceForm, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      className="w-full bg-neutral-50 border border-neutral-200 p-3.5 rounded-xl text-xs font-bold text-[#14181F] focus:border-[#FF7A29] focus:outline-none transition"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-neutral-600 uppercase tracking-wider mb-1.5">Pass Date / Start Date</label>
                    <input
                      type="date"
                      required
                      value={serviceForm.date || toLocalDateString(new Date())}
                      onChange={(e) => setServiceForm({ ...serviceForm, date: e.target.value })}
                      className="w-full bg-neutral-50 border border-neutral-200 p-3.5 rounded-xl text-xs font-bold text-[#14181F] focus:border-[#FF7A29] focus:outline-none transition"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={serviceLoading}
                  className="w-full py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {serviceLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Processing Pass...
                    </>
                  ) : (
                    <>
                      Confirm &amp; Pay ₹{serviceModal.price}
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
    </div>
  );
}

// ==========================================
// ADMIN DASHBOARD APPLICATION (STEP 4)
// ==========================================
function AdminApp() {
  const [adminToken, setAdminToken] = useState(localStorage.getItem('admin_token'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Nav Tab
  const [activeTab, setActiveTab] = useState('today');

  // Today Tab Date
  const getISTTodayDateString = () => {
    const d = new Date();
    // Convert to IST (UTC +5:30)
    const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    const nd = new Date(utc + (3600000 * 5.5));
    const year = nd.getFullYear();
    const month = String(nd.getMonth() + 1).padStart(2, '0');
    const day = String(nd.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [todayDate, setTodayDate] = useState(getISTTodayDateString());

  // Calendar tab date
  const [calendarDate, setCalendarDate] = useState(getISTTodayDateString());
  const [calendarSlots, setCalendarSlots] = useState([]);
  const [selectedSlotDetails, setSelectedSlotDetails] = useState(null);

  // Block Slots tab state
  const [blockDate, setBlockDate] = useState(getISTTodayDateString());
  const [blockSlotsList, setBlockSlotsList] = useState([]);
  const [selectedBlockSlotIds, setSelectedBlockSlotIds] = useState([]);

  // Data state
  const [bookings, setBookings] = useState([]);
  const [servicePasses, setServicePasses] = useState([]);
  const [eventInquiries, setEventInquiries] = useState([]);
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [adminConfirmModal, setAdminConfirmModal] = useState(null);
  const [settingsError, setSettingsError] = useState('');
  
  // Settings Form State
  const [turfName, setTurfName] = useState('');
  const [hoursStart, setHoursStart] = useState('');
  const [hoursEnd, setHoursEnd] = useState('');
  const [duration, setDuration] = useState(60);
  const [priceDay, setPriceDay] = useState(1200);
  const [priceNight, setPriceNight] = useState(1500);
  const [advancePct, setAdvancePct] = useState(40);
  const [sports, setSports] = useState('');
  const [settingsSuccess, setSettingsSuccess] = useState('');

  // Auto-refresh when tab changes
  useEffect(() => {
    if (!adminToken) return;
    loadTabData();
  }, [activeTab, todayDate, calendarDate, blockDate, adminToken]);

  const loadTabData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'today') {
        await fetchBookingsToday();
      } else if (activeTab === 'calendar') {
        await fetchCalendarSlots();
      } else if (activeTab === 'block') {
        await fetchBlockSlots();
      } else if (activeTab === 'pending') {
        await fetchPendingBalances();
      } else if (activeTab === 'passes') {
        await fetchServicePassesAdmin();
      } else if (activeTab === 'inquiries') {
        await fetchEventInquiriesAdmin();
      } else if (activeTab === 'settings') {
        await fetchSettings();
      } else if (activeTab === 'stats') {
        await fetchStats();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchServicePassesAdmin = async () => {
    const res = await fetch('/api/admin/services/passes', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    if (res.ok) {
      const data = await res.json();
      setServicePasses(data);
    }
  };

  const fetchEventInquiriesAdmin = async () => {
    const res = await fetch('/api/admin/events/inquiries', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    if (res.ok) {
      const data = await res.json();
      setEventInquiries(data);
    }
  };

  const fetchBookingsToday = async () => {
    const res = await fetch(`/api/admin/bookings?date=${todayDate}`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    if (res.ok) {
      const data = await res.json();
      setBookings(data);
    }
  };

  const fetchCalendarSlots = async () => {
    const slotsRes = await fetch(`/api/slots?date=${calendarDate}`);
    if (slotsRes.ok) {
      const slotsData = await slotsRes.json();
      setCalendarSlots(slotsData);
    }
    const bRes = await fetch(`/api/admin/bookings?date=${calendarDate}`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    if (bRes.ok) {
      const bData = await bRes.json();
      setBookings(bData);
    }
  };

  const fetchBlockSlots = async () => {
    const slotsRes = await fetch(`/api/slots?date=${blockDate}`);
    if (slotsRes.ok) {
      const slotsData = await slotsRes.json();
      setBlockSlotsList(slotsData);
      setSelectedBlockSlotIds([]);
    }
  };

  const fetchPendingBalances = async () => {
    const res = await fetch('/api/admin/bookings?balance_payment_status=pending&booking_status=confirmed', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    if (res.ok) {
      const data = await res.json();
      setBookings(data);
    }
  };



  const fetchSettings = async () => {
    const res = await fetch('/api/admin/settings', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    if (res.ok) {
      const data = await res.json();
      setSettings(data);
      setTurfName(data.turf_name);
      setHoursStart(data.operating_hours_start);
      setHoursEnd(data.operating_hours_end);
      setDuration(data.slot_duration_minutes);
      setPriceDay(data.price_per_slot_day ?? data.price_per_slot ?? 1200);
      setPriceNight(data.price_per_slot_night ?? data.price_per_slot ?? 1500);
      setAdvancePct(data.advance_payment_percentage);
      setSports(data.sport_types_offered);
      setSettingsSuccess('');
    }
  };

  const fetchStats = async () => {
    const res = await fetch('/api/admin/stats', {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    if (res.ok) {
      const data = await res.json();
      setStats(data);
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }
      localStorage.setItem('admin_token', data.token);
      setAdminToken(data.token);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAdminSignOut = () => {
    localStorage.removeItem('admin_token');
    setAdminToken(null);
    window.location.reload();
  };

  const markBalancePaid = async (bookingId) => {
    setActionLoadingId(bookingId);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/pay-balance`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      if (res.ok) {
        await loadTabData();
        if (selectedSlotDetails && selectedSlotDetails.booking && selectedSlotDetails.booking.id === bookingId) {
          setSelectedSlotDetails({
            ...selectedSlotDetails,
            booking: {
              ...selectedSlotDetails.booking,
              balance_payment_status: 'paid_at_venue'
            }
          });
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const markCompleted = async (bookingId) => {
    setActionLoadingId(bookingId);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/complete`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      if (res.ok) {
        await loadTabData();
        if (selectedSlotDetails && selectedSlotDetails.booking && selectedSlotDetails.booking.id === bookingId) {
          setSelectedSlotDetails({
            ...selectedSlotDetails,
            booking: {
              ...selectedSlotDetails.booking,
              booking_status: 'completed'
            }
          });
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const markNoShow = async (bookingId) => {
    setActionLoadingId(bookingId);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}/no-show`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      if (res.ok) {
        await loadTabData();
        if (selectedSlotDetails && selectedSlotDetails.booking && selectedSlotDetails.booking.id === bookingId) {
          setSelectedSlotDetails({
            ...selectedSlotDetails,
            booking: {
              ...selectedSlotDetails.booking,
              booking_status: 'no_show'
            }
          });
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const requestBalancePaid = (bookingId) => {
    setAdminConfirmModal({
      title: 'Collect Balance Payment',
      message: 'Are you sure you want to mark the balance payment as collected at venue?',
      actionText: 'Collect Balance',
      color: 'amber',
      onConfirm: () => markBalancePaid(bookingId)
    });
  };

  const requestCompleted = (bookingId) => {
    setAdminConfirmModal({
      title: 'Complete Booking',
      message: 'Are you sure you want to mark this court booking as completed?',
      actionText: 'Mark Complete',
      color: 'green',
      onConfirm: () => markCompleted(bookingId)
    });
  };

  const requestNoShow = (bookingId) => {
    setAdminConfirmModal({
      title: 'Player No-Show',
      message: 'Are you sure you want to mark this player as no-show?',
      actionText: 'Mark No-Show',
      color: 'red',
      onConfirm: () => markNoShow(bookingId)
    });
  };

  const toggleBlockSlot = async (slot, shouldBlock) => {
    setActionLoadingId(slot.id);
    try {
      const url = shouldBlock ? '/api/admin/slots/block' : '/api/admin/slots/unblock';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ slot_ids: [slot.id] })
      });
      if (res.ok) {
        await loadTabData();
        setSelectedSlotDetails(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleBulkBlockAction = async (shouldBlock) => {
    if (selectedBlockSlotIds.length === 0) return;
    setLoading(true);
    try {
      const url = shouldBlock ? '/api/admin/slots/block' : '/api/admin/slots/unblock';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ slot_ids: selectedBlockSlotIds })
      });
      if (res.ok) {
        await loadTabData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSettingsSave = async (e) => {
    e.preventDefault();
    setSettingsSuccess('');
    setSettingsError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({
          turf_name: turfName,
          operating_hours_start: hoursStart,
          operating_hours_end: hoursEnd,
          slot_duration_minutes: duration,
          price_per_slot_day: priceDay,
          price_per_slot_night: priceNight,
          advance_payment_percentage: advancePct,
          sport_types_offered: sports
        })
      });
      if (res.ok) {
        setSettingsSuccess('Settings updated successfully!');
        fetch('/api/settings/public').then(r => r.json()).then(data => setPublicSettings(data)).catch(() => {});
        if (selectedDate) fetchSlots(selectedDate, true);
        if (calendarDate) fetchCalendarSlots();
      } else {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save settings');
      }
    } catch (err) {
      setSettingsError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#14181F] text-white flex items-center justify-center p-6 selection:bg-[#FF7A29] selection:text-black">
        <div className="w-full max-w-md border border-white/15 bg-[#1E232C] p-8 rounded-3xl cosmos-shadow-dark">
          <div className="text-center mb-8">
            <img src="/cosmos-logo.png" alt="Cosmos Sports City" className="w-14 h-14 object-contain mx-auto mb-3" style={{ mixBlendMode: 'screen' }} />
            <h2 className="text-xl font-extrabold uppercase tracking-tight text-white">Admin Management Desk</h2>
            <p className="text-xs text-[#2FD9C4] font-semibold tracking-wider uppercase mt-1">Cosmos Sports City • Kozhikode</p>
          </div>

          {loginError && (
            <div className="mb-6 p-4 border border-red-500/30 bg-red-500/10 rounded-xl text-xs text-red-400 font-bold uppercase tracking-wide">
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-5">
            <div>
              <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@goldenarm.com"
                className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FF7A29] focus:ring-1 focus:ring-[#FF7A29] transition"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FF7A29] focus:ring-1 focus:ring-[#FF7A29] transition"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold uppercase text-xs tracking-wider rounded-xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {loginLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Access Admin Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#14181F] text-white flex flex-col md:flex-row selection:bg-[#FF7A29] selection:text-black">
      {/* SIDEBAR NAVIGATION */}
      <aside className="w-full md:w-72 border-b md:border-b-0 md:border-r border-white/10 bg-[#14181F] flex flex-col justify-between p-6 shrink-0">
        <div className="space-y-8">
          <div className="border-b border-white/10 pb-6">
            <div className="flex items-center gap-3 mb-2">
              <img src="/cosmos-logo.png" alt="Cosmos Sports City" className="w-10 h-10 object-contain" style={{ mixBlendMode: 'screen' }} />
              <div>
                <h2 className="text-sm font-extrabold text-white uppercase tracking-tight">Cosmos Admin Desk</h2>
                <span className="text-[10px] text-[#2FD9C4] font-semibold tracking-wider block">Malaparamba, Kozhikode</span>
              </div>
            </div>
          </div>

          <nav className="flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible no-scrollbar gap-2">
            {[
              { id: 'today', label: 'Today\'s Bookings' },
              { id: 'calendar', label: 'Calendar Grid' },
              { id: 'block', label: 'Block Slots' },
              { id: 'pending', label: 'Pending Balances' },
              { id: 'passes', label: 'Badminton & Gym Passes' },
              { id: 'inquiries', label: 'Event Inquiries' },
              { id: 'settings', label: 'Turf Settings' },
              { id: 'stats', label: 'Stats Analytics' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setSelectedSlotDetails(null); }}
                className={`py-3 px-4 text-xs font-bold uppercase tracking-wider rounded-xl text-left whitespace-nowrap transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#FF7A29] text-black shadow-lg font-extrabold'
                    : 'text-neutral-400 hover:text-white hover:bg-[#1E232C]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-6 border-t border-white/10 mt-6 md:mt-0">
          <button
            onClick={handleAdminSignOut}
            className="w-full py-3 bg-[#1E232C] hover:bg-red-600 border border-white/10 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            <XCircle className="w-4 h-4 text-red-400" /> Sign Out Dashboard
          </button>
        </div>
      </aside>

      {/* MAIN DASHBOARD CONTENT */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto bg-[#14181F]">
        {loading && !actionLoadingId ? (
          <div className="min-h-[50vh] flex flex-col items-center justify-center">
            <Loader2 className="w-10 h-10 animate-spin text-[#FF7A29] mb-3" />
            <p className="text-xs text-neutral-400 font-bold uppercase tracking-wider">Querying Admin Database...</p>
          </div>
        ) : (
          <div className="space-y-6 max-w-7xl mx-auto">
            
            {/* TODAY'S BOOKINGS TAB */}
            {activeTab === 'today' && (
              <div className="space-y-6 animate-fade-scale">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/10 pb-6">
                  <div>
                    <span className="text-[10px] font-bold text-[#FF7A29] uppercase tracking-widest block mb-1">
                      Live Check-In Desk
                    </span>
                    <h2 className="text-2xl font-extrabold uppercase text-white tracking-tight">Today's Bookings</h2>
                  </div>
                  <input
                    type="date"
                    value={todayDate}
                    onChange={(e) => setTodayDate(e.target.value)}
                    className="bg-[#1E232C] border border-white/15 p-3 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-[#FF7A29]"
                  />
                </div>

                {bookings.length === 0 ? (
                  <div className="bg-[#1E232C] border border-white/10 rounded-3xl p-12 text-center uppercase tracking-wide cosmos-shadow-dark">
                    <Calendar className="w-12 h-12 text-neutral-500 mx-auto mb-3" />
                    <p className="text-sm font-bold text-white">No Bookings Found</p>
                    <p className="text-xs text-neutral-400 mt-1">There are no records for {todayDate}</p>
                  </div>
                ) : (
                  <div className="bg-[#1E232C] border border-white/10 rounded-3xl overflow-hidden cosmos-shadow-dark">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-[10px] text-neutral-400 uppercase font-extrabold tracking-widest bg-[#14181F]">
                            <th className="p-4">Time Block</th>
                            <th className="p-4">Customer Details</th>
                            <th className="p-4">Finance Breakdown</th>
                            <th className="p-4 text-center">Payment Status</th>
                            <th className="p-4 text-center">Booking Status</th>
                            <th className="p-4 text-right">Quick Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-medium">
                          {bookings.map(b => (
                            <tr key={b.id} className="hover:bg-white/5 transition">
                              <td className="p-4 font-black text-white text-sm">
                                {formatTime12h(b.start_time)} - {formatTime12h(b.end_time)}
                              </td>
                              <td className="p-4">
                                <span className="text-white font-extrabold uppercase block">{b.customer_name}</span>
                                <span className="text-neutral-400 text-xs mt-0.5 block">{b.customer_phone}</span>
                              </td>
                              <td className="p-4">
                                <span className="text-white block font-bold">Total: ₹{b.total_amount}</span>
                                <span className="text-[#2FD9C4] text-xs block font-semibold">Paid Adv: ₹{b.advance_paid_amount}</span>
                              </td>
                              <td className="p-4 text-center">
                                {b.balance_payment_status === 'paid_at_venue' ? (
                                  <span className="inline-block px-3 py-1 bg-[#2FD9C4]/10 text-[#2FD9C4] border border-[#2FD9C4]/30 text-[10px] font-bold uppercase rounded-full">Paid at Venue</span>
                                ) : (
                                  <span className="inline-block px-3 py-1 bg-[#FF7A29]/10 text-[#FF7A29] border border-[#FF7A29]/30 text-[10px] font-bold uppercase rounded-full">Pending (₹{b.balance_amount})</span>
                                )}
                              </td>
                              <td className="p-4 text-center">
                                <span className={`inline-block px-3 py-1 text-[10px] font-extrabold uppercase rounded-full border ${
                                  b.booking_status === 'confirmed' ? 'bg-[#2FD9C4]/10 text-[#2FD9C4] border-[#2FD9C4]/30' :
                                  b.booking_status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                                  b.booking_status === 'no_show' ? 'bg-red-500/10 text-red-400 border-red-500/30' :
                                  'bg-neutral-800 text-neutral-400 border-neutral-700/50'
                                }`}>
                                  {b.booking_status}
                                </span>
                              </td>
                              <td className="p-4 text-right space-x-2">
                                {b.balance_payment_status === 'pending' && b.booking_status === 'confirmed' && (
                                  <button
                                    disabled={actionLoadingId === b.id}
                                    onClick={() => requestBalancePaid(b.id)}
                                    className="px-3 py-1.5 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-lg transition cursor-pointer"
                                  >
                                    {actionLoadingId === b.id ? 'Saving...' : 'Collect Bal'}
                                  </button>
                                )}
                                {b.booking_status === 'confirmed' && (
                                  <>
                                    <button
                                      disabled={actionLoadingId === b.id}
                                      onClick={() => requestCompleted(b.id)}
                                      className="px-3 py-1.5 bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black font-extrabold text-xs uppercase tracking-wider rounded-lg transition cursor-pointer"
                                    >
                                      Complete
                                    </button>
                                    <button
                                      disabled={actionLoadingId === b.id}
                                      onClick={() => requestNoShow(b.id)}
                                      className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-lg transition cursor-pointer"
                                    >
                                      No-Show
                                    </button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CALENDAR GRID TAB */}
            {activeTab === 'calendar' && (
              <div className="space-y-6 animate-fade-scale">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/10 pb-6">
                  <div>
                    <span className="text-[10px] font-bold text-[#2FD9C4] uppercase tracking-widest block mb-1">
                      Venue Schedule Matrix
                    </span>
                    <h2 className="text-2xl font-extrabold uppercase text-white tracking-tight">Calendar Grid Inspection</h2>
                  </div>
                  <input
                    type="date"
                    value={calendarDate}
                    onChange={(e) => { setCalendarDate(e.target.value); setSelectedSlotDetails(null); }}
                    className="bg-[#1E232C] border border-white/15 p-3 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-[#2FD9C4]"
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-4">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-400">Slots Board ({calendarDate})</h3>
                    {calendarSlots.length === 0 ? (
                      <div className="bg-[#1E232C] border border-white/10 rounded-3xl p-10 text-center cosmos-shadow-dark">
                        <p className="text-xs font-bold text-neutral-400 uppercase tracking-wider">No Slots Seeded</p>
                        <p className="text-[10px] text-neutral-500 mt-1 uppercase">Click Turf Settings to seed operating hours.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {calendarSlots.map(slot => {
                          const hasB = bookings.find(b => b.slot_id === slot.id);
                          let borderClass = 'border-white/10 text-neutral-400';
                          let bgClass = 'bg-[#1E232C]';
                          if (slot.status === 'available') {
                            borderClass = 'border-[#2FD9C4]/40 text-[#2FD9C4] hover:border-[#2FD9C4]';
                          } else if (slot.status === 'booked') {
                            borderClass = 'border-red-500/40 text-red-400 hover:border-red-500';
                          } else if (slot.status === 'blocked') {
                            borderClass = 'border-neutral-700 text-neutral-500';
                            bgClass = 'bg-[#14181F]';
                          } else if (slot.status === 'held') {
                            borderClass = 'border-[#FF7A29]/40 text-[#FF7A29] hover:border-[#FF7A29]';
                          }

                          const isActive = selectedSlotDetails && selectedSlotDetails.id === slot.id;

                          return (
                            <button
                              key={slot.id}
                              onClick={() => setSelectedSlotDetails({ ...slot, booking: hasB })}
                              className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${borderClass} ${bgClass} ${
                                isActive ? 'ring-2 ring-[#FF7A29] shadow-lg' : ''
                              }`}
                            >
                              <span className="text-xs font-extrabold uppercase tracking-tight block">
                                {formatTime12h(slot.start_time)}
                              </span>
                              <span className="text-[10px] uppercase tracking-widest font-extrabold mt-3 block">
                                {slot.status}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-400">Slot Inspector</h3>
                    {selectedSlotDetails ? (
                      <div className="bg-[#1E232C] border border-white/15 rounded-3xl p-6 space-y-6 cosmos-shadow-dark animate-fade-scale">
                        <div>
                          <span className={`text-[10px] border px-3 py-1 font-extrabold uppercase tracking-widest rounded-full ${
                            selectedSlotDetails.status === 'available' ? 'border-[#2FD9C4] text-[#2FD9C4]' :
                            selectedSlotDetails.status === 'booked' ? 'border-red-500 text-red-400' :
                            selectedSlotDetails.status === 'blocked' ? 'border-neutral-600 text-neutral-400' :
                            'border-[#FF7A29] text-[#FF7A29]'
                          }`}>
                            {selectedSlotDetails.status}
                          </span>
                          <h3 className="text-xl font-extrabold text-white mt-4 uppercase">
                            {formatTime12h(selectedSlotDetails.start_time)} - {formatTime12h(selectedSlotDetails.end_time)}
                          </h3>
                          <p className="text-xs text-neutral-400 font-semibold mt-1">Date: {formatDateDisplayShort(selectedSlotDetails.date)}</p>
                        </div>

                        {selectedSlotDetails.status === 'booked' && selectedSlotDetails.booking && (
                          <div className="space-y-4 pt-4 border-t border-white/10 text-xs">
                            <div>
                              <span className="text-[10px] text-neutral-400 uppercase font-bold block">Customer Name</span>
                              <span className="text-white font-extrabold uppercase block">{selectedSlotDetails.booking.customer_name}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-neutral-400 uppercase font-bold block">Phone Number</span>
                              <span className="text-white font-bold block">{selectedSlotDetails.booking.customer_phone}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-neutral-400 uppercase font-bold block">Advance Paid</span>
                              <span className="text-[#2FD9C4] font-bold block">₹{selectedSlotDetails.booking.advance_paid_amount}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-neutral-400 uppercase font-bold block">Venue Balance</span>
                              {selectedSlotDetails.booking.balance_payment_status === 'paid_at_venue' ? (
                                <span className="text-[#2FD9C4] font-bold block">Paid: ₹{selectedSlotDetails.booking.balance_amount}</span>
                              ) : (
                                <span className="text-[#FF7A29] font-bold block">Pending: ₹{selectedSlotDetails.booking.balance_amount}</span>
                              )}
                            </div>

                            <div className="pt-4 border-t border-white/10 flex flex-wrap gap-2">
                              {selectedSlotDetails.booking.balance_payment_status === 'pending' && (
                                <button
                                  disabled={actionLoadingId === selectedSlotDetails.id}
                                  onClick={() => requestBalancePaid(selectedSlotDetails.booking.id)}
                                  className="py-2.5 px-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                                >
                                  Collect Balance
                                </button>
                              )}
                              {selectedSlotDetails.booking.booking_status === 'confirmed' && (
                                <>
                                  <button
                                    disabled={actionLoadingId === selectedSlotDetails.id}
                                    onClick={() => requestCompleted(selectedSlotDetails.booking.id)}
                                    className="py-2.5 px-4 bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                                  >
                                    Complete
                                  </button>
                                  <button
                                    disabled={actionLoadingId === selectedSlotDetails.id}
                                    onClick={() => requestNoShow(selectedSlotDetails.booking.id)}
                                    className="py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                                  >
                                    No-Show
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        )}

                        {selectedSlotDetails.status === 'available' && (
                          <div className="pt-4 border-t border-white/10">
                            <button
                              disabled={actionLoadingId === selectedSlotDetails.id}
                              onClick={() => toggleBlockSlot(selectedSlotDetails, true)}
                              className="w-full py-3.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition shadow-md"
                            >
                              {actionLoadingId === selectedSlotDetails.id ? 'Processing...' : 'Block Slot'}
                            </button>
                          </div>
                        )}

                        {selectedSlotDetails.status === 'blocked' && (
                          <div className="pt-4 border-t border-white/10">
                            <button
                              disabled={actionLoadingId === selectedSlotDetails.id}
                              onClick={() => toggleBlockSlot(selectedSlotDetails, false)}
                              className="w-full py-3.5 bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition shadow-md"
                            >
                              {actionLoadingId === selectedSlotDetails.id ? 'Processing...' : 'Unblock Slot'}
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-[#1E232C] border border-white/10 border-dashed rounded-3xl p-8 text-center text-xs text-neutral-400 uppercase font-medium">
                        Select a slot on the grid to inspect details
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* BLOCK SLOTS TAB */}
            {activeTab === 'block' && (
              <div className="space-y-6 animate-fade-scale">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/10 pb-6">
                  <div>
                    <span className="text-[10px] font-bold text-red-400 uppercase tracking-widest block mb-1">
                      Maintenance Lock
                    </span>
                    <h2 className="text-2xl font-extrabold uppercase text-white tracking-tight">Block / Unblock Slots</h2>
                  </div>
                  <input
                    type="date"
                    value={blockDate}
                    onChange={(e) => setBlockDate(e.target.value)}
                    className="bg-[#1E232C] border border-white/15 p-3 rounded-xl text-xs font-bold text-white focus:outline-none focus:border-[#FF7A29]"
                  />
                </div>

                <div className="bg-[#1E232C] border border-white/15 rounded-3xl p-6 sm:p-8 space-y-6 cosmos-shadow-dark">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-white/10 gap-4">
                    <span className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                      {selectedBlockSlotIds.length} Slots Selected
                    </span>
                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() => setSelectedBlockSlotIds([])}
                        className="text-xs text-neutral-400 hover:text-white cursor-pointer px-3 py-2"
                      >
                        Clear Selection
                      </button>
                      <button
                        disabled={selectedBlockSlotIds.length === 0}
                        onClick={() => handleBulkBlockAction(true)}
                        className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold uppercase tracking-wider rounded-xl disabled:opacity-30 cursor-pointer shadow-md"
                      >
                        Block Selected
                      </button>
                      <button
                        disabled={selectedBlockSlotIds.length === 0}
                        onClick={() => handleBulkBlockAction(false)}
                        className="px-5 py-2.5 bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black text-xs font-extrabold uppercase tracking-wider rounded-xl disabled:opacity-30 cursor-pointer shadow-md"
                      >
                        Unblock Selected
                      </button>
                    </div>
                  </div>

                  {blockSlotsList.length === 0 ? (
                    <div className="p-10 text-center text-neutral-400 text-xs uppercase font-bold">
                      No slots generated for this date.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {blockSlotsList.map(slot => {
                        const isBooked = slot.status === 'booked';
                        const isHeld = slot.status === 'held';
                        const isChecked = selectedBlockSlotIds.includes(slot.id);
                        
                        return (
                          <label
                            key={slot.id}
                            className={`p-4 border rounded-2xl text-xs font-bold uppercase cursor-pointer flex items-center gap-3 transition select-none ${
                              isBooked || isHeld ? 'border-white/5 bg-[#14181F] text-neutral-500 cursor-not-allowed' :
                              isChecked ? 'border-[#FF7A29] bg-[#FF7A29]/15 text-white' :
                              slot.status === 'blocked' ? 'border-red-500/30 text-red-400 bg-red-500/10' :
                              'border-white/10 bg-[#14181F] text-neutral-300 hover:border-white/30'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={isBooked || isHeld}
                              checked={isChecked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedBlockSlotIds([...selectedBlockSlotIds, slot.id]);
                                } else {
                                  setSelectedBlockSlotIds(selectedBlockBlockSlotIds => selectedBlockBlockSlotIds.filter(id => id !== slot.id));
                                }
                              }}
                              className="w-4 h-4 accent-[#FF7A29]"
                            />
                            <div className="flex-1">
                              <span className="block font-extrabold">{formatTime12h(slot.start_time)}</span>
                              <span className="text-[10px] text-neutral-400 uppercase tracking-wider mt-0.5 block">
                                Status: {slot.status} {isBooked ? '(Booked)' : ''}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* PENDING BALANCES TAB */}
            {activeTab === 'pending' && (
              <div className="space-y-6 animate-fade-scale">
                <div className="border-b border-white/10 pb-6">
                  <span className="text-[10px] font-bold text-[#FF7A29] uppercase tracking-widest block mb-1">
                    Accounts Collection Desk
                  </span>
                  <h2 className="text-2xl font-extrabold uppercase text-white tracking-tight">Pending Balances</h2>
                </div>

                {bookings.length === 0 ? (
                  <div className="bg-[#1E232C] border border-white/10 rounded-3xl p-12 text-center uppercase tracking-wide cosmos-shadow-dark">
                    <CheckCircle2 className="w-12 h-12 text-[#2FD9C4] mx-auto mb-3" />
                    <p className="text-sm font-bold text-white">All Balances Cleared</p>
                    <p className="text-xs text-neutral-400 mt-1">There are no pending venue balance payments recorded</p>
                  </div>
                ) : (
                  <div className="bg-[#1E232C] border border-white/10 rounded-3xl overflow-hidden cosmos-shadow-dark">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-[10px] text-neutral-400 uppercase font-extrabold tracking-widest bg-[#14181F]">
                            <th className="p-4">Play Date</th>
                            <th className="p-4">Time Block</th>
                            <th className="p-4">Customer Details</th>
                            <th className="p-4 text-center">Remaining Balance</th>
                            <th className="p-4 text-right">Quick Collection</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-medium text-neutral-300">
                          {bookings.map(b => (
                            <tr key={b.id} className="hover:bg-white/5 transition">
                              <td className="p-4 text-white font-extrabold">
                                {formatDateDisplayShort(b.date)}
                              </td>
                              <td className="p-4 font-black">
                                {formatTime12h(b.start_time)} - {formatTime12h(b.end_time)}
                              </td>
                              <td className="p-4">
                                <span className="text-white font-bold uppercase block">{b.customer_name}</span>
                                <span className="text-neutral-400 text-xs mt-0.5 block">{b.customer_phone}</span>
                              </td>
                              <td className="p-4 text-center font-extrabold text-[#FF7A29] text-base">
                                ₹{b.balance_amount}
                              </td>
                              <td className="p-4 text-right">
                                <button
                                  disabled={actionLoadingId === b.id}
                                  onClick={() => requestBalancePaid(b.id)}
                                  className="px-4 py-2 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer shadow-md"
                                >
                                  {actionLoadingId === b.id ? 'Updating...' : 'Collect Cash'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BADMINTON & GYM PASSES TAB */}
            {activeTab === 'passes' && (
              <div className="space-y-6 animate-fade-scale">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/10 pb-6">
                  <div>
                    <span className="text-[10px] font-bold text-[#FF7A29] uppercase tracking-widest block mb-1">
                      Multi-Sport Facility Desk
                    </span>
                    <h2 className="text-2xl font-extrabold uppercase text-white tracking-tight">
                      Badminton &amp; Gym Passes ({servicePasses.length})
                    </h2>
                  </div>
                  <button
                    onClick={fetchServicePassesAdmin}
                    className="px-4 py-2 bg-[#1E232C] hover:bg-[#2FD9C4] hover:text-black border border-white/15 text-neutral-300 font-bold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer"
                  >
                    Refresh List ↻
                  </button>
                </div>

                {servicePasses.length === 0 ? (
                  <div className="bg-[#1E232C] border border-white/10 rounded-3xl p-12 text-center uppercase tracking-wide cosmos-shadow-dark">
                    <ShieldCheck className="w-12 h-12 text-[#2FD9C4] mx-auto mb-3" />
                    <p className="text-sm font-bold text-white">No Service Passes Issued</p>
                    <p className="text-xs text-neutral-400 mt-1">Booked badminton court passes, gym memberships, and coaching passes will display here</p>
                  </div>
                ) : (
                  <div className="bg-[#1E232C] border border-white/10 rounded-3xl overflow-hidden cosmos-shadow-dark">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-[10px] text-neutral-400 uppercase font-extrabold tracking-widest bg-[#14181F]">
                            <th className="p-4">Pass ID</th>
                            <th className="p-4">Category / Facility</th>
                            <th className="p-4">Pass Title &amp; Plan</th>
                            <th className="p-4">Customer Details</th>
                            <th className="p-4">Valid Date</th>
                            <th className="p-4 text-right">Amount Paid</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-medium text-neutral-300">
                          {servicePasses.map(p => (
                            <tr key={p.id} className="hover:bg-white/5 transition">
                              <td className="p-4 font-mono font-bold text-[#FF7A29]">
                                {p.id}
                              </td>
                              <td className="p-4">
                                <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${
                                  p.category === 'badminton' ? 'bg-[#FF7A29]/10 text-[#FF7A29] border-[#FF7A29]/30' :
                                  p.category === 'gym' ? 'bg-[#2FD9C4]/10 text-[#2FD9C4] border-[#2FD9C4]/30' :
                                  'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                }`}>
                                  {p.category === 'badminton' ? 'Badminton Arena' : p.category === 'gym' ? 'Fitness Gym' : 'Super Combo'}
                                </span>
                              </td>
                              <td className="p-4">
                                <span className="text-white font-bold block">{p.title}</span>
                                {p.price_details && <span className="text-neutral-400 text-[10px] block mt-0.5">{p.price_details}</span>}
                              </td>
                              <td className="p-4">
                                <span className="text-white font-bold uppercase block">{p.customer_name}</span>
                                <span className="text-neutral-400 text-xs mt-0.5 block">{p.customer_phone}</span>
                              </td>
                              <td className="p-4 text-neutral-300 font-bold">
                                {p.valid_date || p.date}
                              </td>
                              <td className="p-4 text-right font-extrabold text-[#2FD9C4] text-base">
                                ₹{p.price}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* EVENT INQUIRIES TAB */}
            {activeTab === 'inquiries' && (
              <div className="space-y-6 animate-fade-scale">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/10 pb-6">
                  <div>
                    <span className="text-[10px] font-bold text-[#2FD9C4] uppercase tracking-widest block mb-1">
                      Corporate &amp; Tournament Desk
                    </span>
                    <h2 className="text-2xl font-extrabold uppercase text-white tracking-tight">
                      Event Reservation Inquiries ({eventInquiries.length})
                    </h2>
                  </div>
                  <button
                    onClick={fetchEventInquiriesAdmin}
                    className="px-4 py-2 bg-[#1E232C] hover:bg-[#FF7A29] hover:text-black border border-white/15 text-neutral-300 font-bold text-xs uppercase tracking-wider rounded-xl transition cursor-pointer"
                  >
                    Refresh List ↻
                  </button>
                </div>

                {eventInquiries.length === 0 ? (
                  <div className="bg-[#1E232C] border border-white/10 rounded-3xl p-12 text-center uppercase tracking-wide cosmos-shadow-dark">
                    <Trophy className="w-12 h-12 text-[#FF7A29] mx-auto mb-3" />
                    <p className="text-sm font-bold text-white">No Event Inquiries Submitted</p>
                    <p className="text-xs text-neutral-400 mt-1">Corporate tournament &amp; full venue inquiries submitted by customers will display here</p>
                  </div>
                ) : (
                  <div className="bg-[#1E232C] border border-white/10 rounded-3xl overflow-hidden cosmos-shadow-dark">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-[10px] text-neutral-400 uppercase font-extrabold tracking-widest bg-[#14181F]">
                            <th className="p-4">Ref ID</th>
                            <th className="p-4">Company / Organization</th>
                            <th className="p-4">Contact Person</th>
                            <th className="p-4">Requested Date</th>
                            <th className="p-4">Event Type</th>
                            <th className="p-4 text-right">Inquiry Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-medium text-neutral-300">
                          {eventInquiries.map(e => (
                            <tr key={e.id} className="hover:bg-white/5 transition">
                              <td className="p-4 font-mono font-bold text-[#2FD9C4]">
                                {e.id}
                              </td>
                              <td className="p-4 text-white font-extrabold uppercase">
                                {e.company || 'Private Event'}
                              </td>
                              <td className="p-4">
                                <span className="text-white font-bold uppercase block">{e.name}</span>
                                <span className="text-neutral-400 text-xs mt-0.5 block">{e.phone}</span>
                              </td>
                              <td className="p-4 font-bold text-[#FF7A29]">
                                {e.date || 'Flexible Date'}
                              </td>
                              <td className="p-4 text-neutral-300 font-semibold">
                                {e.event_type}
                              </td>
                              <td className="p-4 text-right">
                                <span className="text-[10px] font-extrabold uppercase bg-[#2FD9C4]/10 text-[#2FD9C4] border border-[#2FD9C4]/30 px-3 py-1 rounded-full inline-block">
                                  Coordinator Assigned
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TURF SETTINGS TAB */}
            {activeTab === 'settings' && (
              <div className="space-y-6 animate-fade-scale">
                <div className="border-b border-white/10 pb-6">
                  <span className="text-[10px] font-bold text-[#2FD9C4] uppercase tracking-widest block mb-1">
                    System Parameters
                  </span>
                  <h2 className="text-2xl font-extrabold uppercase text-white tracking-tight">Turf Settings &amp; Rates</h2>
                </div>

                {settingsSuccess && (
                  <div className="p-4 border border-[#2FD9C4]/30 bg-[#2FD9C4]/10 text-[#2FD9C4] rounded-2xl text-xs font-bold uppercase tracking-wider">
                    {settingsSuccess}
                  </div>
                )}

                <form onSubmit={handleSettingsSave} className="bg-[#1E232C] border border-white/15 rounded-3xl p-6 sm:p-8 space-y-6 max-w-3xl cosmos-shadow-dark">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Venue Name</label>
                      <input
                        type="text"
                        required
                        value={turfName}
                        onChange={(e) => setTurfName(e.target.value)}
                        className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#FF7A29]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Sports Offered</label>
                      <input
                        type="text"
                        required
                        value={sports}
                        onChange={(e) => setSports(e.target.value)}
                        className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#FF7A29]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Operating Hours Start</label>
                      <input
                        type="time"
                        required
                        value={hoursStart}
                        onChange={(e) => setHoursStart(e.target.value)}
                        className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#FF7A29]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Operating Hours End</label>
                      <input
                        type="time"
                        required
                        value={hoursEnd}
                        onChange={(e) => setHoursEnd(e.target.value)}
                        className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#FF7A29]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Slot Duration</label>
                      <select
                        value={duration}
                        onChange={(e) => setDuration(parseInt(e.target.value, 10))}
                        className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#FF7A29]"
                      >
                        <option value={30}>30 Minutes</option>
                        <option value={60}>60 Minutes (1 Hour)</option>
                        <option value={90}>90 Minutes</option>
                        <option value={120}>120 Minutes (2 Hours)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Day Rate (6 AM - 7 PM) (₹)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={priceDay}
                        onChange={(e) => setPriceDay(parseFloat(e.target.value))}
                        className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#FF7A29]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Night Rate (7 PM - 6 AM) (₹)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={priceNight}
                        onChange={(e) => setPriceNight(parseFloat(e.target.value))}
                        className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#FF7A29]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block mb-2">Advance Percentage (%)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        max={100}
                        value={advancePct}
                        onChange={(e) => setAdvancePct(parseInt(e.target.value, 10))}
                        className="w-full bg-[#14181F] border border-white/15 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#FF7A29]"
                      />
                    </div>
                  </div>

                  <div className="pt-6 border-t border-white/10 text-right">
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-8 py-4 bg-[#FF7A29] hover:bg-[#ff8a42] text-black font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg transition cursor-pointer"
                    >
                      {loading ? 'Saving...' : 'Save Settings Override'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* STATS ANALYTICS TAB */}
            {activeTab === 'stats' && (
              <div className="space-y-6 animate-fade-scale">
                <div className="border-b border-white/10 pb-6">
                  <span className="text-[10px] font-bold text-[#FF7A29] uppercase tracking-widest block mb-1">
                    Revenue & Analytics
                  </span>
                  <h2 className="text-2xl font-extrabold uppercase text-white tracking-tight">Stats &amp; Performance</h2>
                </div>

                {stats ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="bg-[#1E232C] border border-white/15 rounded-3xl p-6 cosmos-shadow-dark">
                        <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Revenue This Month</span>
                        <div className="flex items-baseline gap-3 mt-3">
                          <span className="text-4xl font-black text-[#FF7A29]">₹{stats.revenueThisMonth ?? 0}</span>
                          {stats.monthOverMonthChangePct !== undefined && (
                            <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${stats.monthOverMonthChangePct >= 0 ? 'bg-[#2FD9C4]/10 text-[#2FD9C4] border-[#2FD9C4]/30' : 'bg-red-500/10 text-red-400 border-red-500/30'}`}>
                              {stats.monthOverMonthChangePct >= 0 ? `+${stats.monthOverMonthChangePct}%` : `${stats.monthOverMonthChangePct}%`}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-neutral-500 block mt-2 uppercase font-semibold">
                          Last Month: ₹{stats.revenueLastMonth ?? 0}
                        </span>
                      </div>

                      <div className="bg-[#1E232C] border border-white/15 rounded-3xl p-6 cosmos-shadow-dark">
                        <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Revenue This Week</span>
                        <span className="block text-4xl font-black text-white mt-3">₹{stats.revenueThisWeek}</span>
                        <span className="text-[10px] text-neutral-500 block mt-2 uppercase font-semibold">(Advance + Counter cash)</span>
                      </div>

                      <div className="bg-[#1E232C] border border-white/15 rounded-3xl p-6 cosmos-shadow-dark">
                        <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Bookings This Month</span>
                        <span className="block text-4xl font-black text-[#2FD9C4] mt-3">{stats.bookingsThisMonth}</span>
                        <span className="text-[10px] text-neutral-500 block mt-2 uppercase font-semibold">Confirmed &amp; Completed slots</span>
                      </div>
                    </div>

                    {/* Recharts Area Chart */}
                    <InteractiveRevenueChart rawChartData={stats.chartData || []} />
                  </>
                ) : (
                  <div className="text-center p-8 text-neutral-400 text-xs">No stats data found.</div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* CONFIRMATION MODAL */}
      {adminConfirmModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1E232C] border border-white/15 p-6 rounded-3xl shadow-2xl relative animate-fade-scale text-white">
            <h3 className="text-lg font-extrabold uppercase tracking-tight mb-2 flex items-center gap-2">
              <AlertTriangle className={`w-5 h-5 ${
                adminConfirmModal.color === 'amber' ? 'text-[#FF7A29]' :
                adminConfirmModal.color === 'green' ? 'text-[#2FD9C4]' : 'text-red-500'
              }`} />
              {adminConfirmModal.title}
            </h3>
            <p className="text-xs text-neutral-300 font-normal mb-6 leading-relaxed">
              {adminConfirmModal.message}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setAdminConfirmModal(null)}
                className="px-4 py-2.5 border border-white/15 text-neutral-300 hover:text-white font-bold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = adminConfirmModal.onConfirm;
                  setAdminConfirmModal(null);
                  if (action) action();
                }}
                className={`px-5 py-2.5 font-extrabold text-xs uppercase tracking-wider rounded-xl cursor-pointer transition shadow-md ${
                  adminConfirmModal.color === 'amber' ? 'bg-[#FF7A29] hover:bg-[#ff8a42] text-black' :
                  adminConfirmModal.color === 'green' ? 'bg-[#2FD9C4] hover:bg-[#4fe5d3] text-black' :
                  'bg-red-600 hover:bg-red-700 text-white'
                }`}
              >
                {adminConfirmModal.actionText}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// RECHARTS INTERACTIVE AREA CHART COMPONENT
// ==========================================
function InteractiveRevenueChart({ rawChartData = [] }) {
  const [timeRange, setTimeRange] = useState("30d");

  const filteredData = React.useMemo(() => {
    if (!rawChartData || rawChartData.length === 0) return [];
    
    const lastDateStr = rawChartData[rawChartData.length - 1]?.date || new Date().toISOString().split('T')[0];
    const referenceDate = new Date(lastDateStr);

    let daysToSubtract = 30;
    if (timeRange === "90d") daysToSubtract = 90;
    if (timeRange === "7d") daysToSubtract = 7;

    const startDate = new Date(referenceDate);
    startDate.setDate(startDate.getDate() - daysToSubtract);

    return rawChartData.filter((item) => {
      const d = new Date(item.date);
      return d >= startDate;
    });
  }, [rawChartData, timeRange]);

  return (
    <div className="bg-[#1E232C] border border-white/15 rounded-3xl p-6 sm:p-8 space-y-6 cosmos-shadow-dark">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-white/10 pb-5">
        <div>
          <h3 className="text-lg font-extrabold uppercase text-white tracking-tight">Revenue vs Time Trend</h3>
          <p className="text-xs text-neutral-400 font-medium mt-0.5">
            Interactive daily earnings breakdown
          </p>
        </div>

        {/* Timeframe Filter Dropdown */}
        <div className="flex items-center gap-2">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="bg-[#14181F] border border-white/15 text-white text-xs font-bold uppercase tracking-wider px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-[#FF7A29] cursor-pointer"
          >
            <option value="90d">Last 3 months</option>
            <option value="30d">Last 30 days</option>
            <option value="7d">Last 7 days</option>
          </select>
        </div>
      </div>

      {/* Recharts Area Chart */}
      <div className="pt-2">
        {filteredData.length > 0 ? (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={filteredData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF7A29" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#FF7A29" stopOpacity={0.05} />
                  </linearGradient>
                </defs>

                <CartesianGrid vertical={false} stroke="#2A303C" strokeDasharray="3 3" />

                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={24}
                  tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 700 }}
                  tickFormatter={(value) => {
                    const d = new Date(value);
                    return d.toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    });
                  }}
                />

                <Tooltip
                  cursor={{ stroke: '#FF7A29', strokeWidth: 1 }}
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const formattedDate = new Date(label).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric"
                      });
                      const revAmt = payload[0]?.value || 0;

                      return (
                        <div className="bg-[#14181F] border border-white/15 p-4 rounded-2xl shadow-xl text-xs space-y-1.5 min-w-[160px]">
                          <p className="font-extrabold text-white border-b border-white/10 pb-1.5">{formattedDate}</p>
                          <div className="flex justify-between items-center text-[#FF7A29] font-extrabold pt-1">
                            <span>Revenue:</span>
                            <span className="text-sm">₹{revAmt}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />

                <Area
                  dataKey="revenue"
                  type="monotone"
                  fill="url(#fillRevenue)"
                  stroke="#FF7A29"
                  strokeWidth={3}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="text-center py-12 text-neutral-400 text-xs font-bold uppercase tracking-wider">
            No chart data recorded for the selected timeframe.
          </div>
        )}

        {/* Custom Legend */}
        <div className="flex justify-center items-center gap-6 mt-6 pt-4 border-t border-white/10 text-xs font-extrabold uppercase tracking-wider">
          <span className="flex items-center gap-2 text-[#FF7A29]">
            <span className="w-3 h-3 bg-[#FF7A29] rounded-full inline-block shadow-[0_0_8px_rgba(255,122,41,0.6)]"></span> Venue Revenue
          </span>
        </div>
      </div>
    </div>
  );
}
