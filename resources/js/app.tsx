import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';
import { toast } from 'sonner';

import { Toaster } from '@/components/ui/sonner';
import AdminLayout from '@/layouts/AdminLayout';
import AppLayout from '@/layouts/AppLayout';

/** Pages that fill the whole screen themselves: sign-in, the practice room and its report. */
const FULL_SCREEN = ['Auth/Login', 'Onboarding/Show', 'Lessons/Show', 'Attempts/Show', 'Error'];

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#ee3a8c',
    },
    layout: (name) => {
        if (name.startsWith('Admin/')) {
            return AdminLayout;
        }

        return FULL_SCREEN.includes(name) ? undefined : AppLayout;
    },
    withApp: (app) => (
        <>
            {app}
            <Toaster position="top-center" />
        </>
    ),
});

if (typeof document !== 'undefined') {
    router.on('flash', (event) => {
        const message = event.detail.flash.toast;
        // The admin Studio shows what was flashed in a bar of its own.
        if (typeof message === 'string' && !window.location.pathname.startsWith('/admin')) {
            toast(message);
        }
    });

    if (import.meta.env.DEV) {
        document.addEventListener('laravel:restarted', (event) => {
            event.preventDefault();
            router.reload();
        });
    }
}
