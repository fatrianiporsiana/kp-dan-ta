<?php

namespace App\Providers;

use App\Models\CatatanRevisiTA;
use App\Models\HasilSidangTA;
use App\Models\JadwalSidangTA;
use App\Models\LogbookKP;
use App\Models\PembimbingKP;
use App\Models\PembimbingTA;
use App\Models\PendaftaranKP;
use App\Models\PendaftaranTA;
use App\Models\PengajuanSidangTA;
use App\Models\PengujiTA;
use App\Models\PenilaianKP;
use App\Models\PenilaianSidangTA;
use App\Models\PenyelesaianKP;
use App\Models\PerpanjanganKP;
use App\Models\PerpanjanganTA;
use App\Models\RevisiSidangTA;
use App\Observers\NotifikasiObserver;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Notifikasi dalam aplikasi dibuat dari perubahan data model-model berikut.
        foreach ([
            PendaftaranKP::class,
            PembimbingKP::class,
            LogbookKP::class,
            PerpanjanganKP::class,
            PenyelesaianKP::class,
            PendaftaranTA::class,
            PembimbingTA::class,
            PerpanjanganTA::class,
            PengajuanSidangTA::class,
            JadwalSidangTA::class,
            PengujiTA::class,
            PenilaianKP::class,
            PenilaianSidangTA::class,
            HasilSidangTA::class,
            RevisiSidangTA::class,
            CatatanRevisiTA::class,
        ] as $model) {
            $model::observe(NotifikasiObserver::class);
        }

        // Tautan reset password mengarah ke halaman frontend (bukan ke API).
        ResetPassword::toMailUsing(function ($notifiable, string $token) {
            $url = rtrim((string) config('app.frontend_url'), '/')
                . '/reset-password?token=' . $token
                . '&email=' . urlencode($notifiable->getEmailForPasswordReset());

            $menit = (int) config('auth.passwords.' . config('auth.defaults.passwords') . '.expire', 60);

            return (new MailMessage)
                ->subject('Reset password akun Sistem KP & TA')
                ->line('Kami menerima permintaan untuk mengatur ulang password akun kamu.')
                ->action('Atur Ulang Password', $url)
                ->line("Tautan ini berlaku selama {$menit} menit.")
                ->line('Jika kamu tidak meminta reset password, abaikan email ini.');
        });
    }
}
