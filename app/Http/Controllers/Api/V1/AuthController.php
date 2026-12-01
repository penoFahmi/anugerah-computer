<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\V1\UserResource;
use App\Models\User;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    use ApiResponse;

    /**
     * Login mobile (Flutter / Postman) menggunakan Laravel Sanctum Bearer Token.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        $user = User::with('roles')->where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return $this->errorResponse(
                message: 'Email atau kata sandi salah.',
                statusCode: 401,
                errorCode: 'INVALID_CREDENTIALS'
            );
        }

        if (! $user->is_active) {
            return $this->errorResponse(
                message: 'Akun Anda telah dinonaktifkan. Hubungi administrator.',
                statusCode: 403,
                errorCode: 'ACCOUNT_INACTIVE'
            );
        }

        $deviceName = $validated['device_name'] ?? $request->userAgent() ?? 'flutter-mobile';
        $token = $user->createToken($deviceName)->plainTextToken;

        return $this->successResponse([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => new UserResource($user),
        ], 'Login berhasil.');
    }

    /**
     * Ambil informasi user yang sedang login beserta daftar role aktif.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load('roles');

        return $this->successResponse(
            new UserResource($user),
            'Profil user berhasil dimuat.'
        );
    }

    /**
     * Logout dan hapus token Sanctum saat ini.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return $this->successResponse(null, 'Logout berhasil. Token telah dicabut.');
    }

    /**
     * Perbarui data profil user yang sedang login.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone_number' => ['nullable', 'string', 'max:20', Rule::unique('users', 'phone_number')->ignore($user->id)],
        ]);

        $user->update($validated);

        return $this->successResponse(
            new UserResource($user->fresh('roles')),
            'Profil berhasil diperbarui.'
        );
    }

    /**
     * Ubah password user yang sedang login.
     */
    public function updatePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        if (! Hash::check($validated['current_password'], $user->password)) {
            return $this->errorResponse(
                message: 'Kata sandi saat ini tidak sesuai.',
                statusCode: 422,
                errors: ['current_password' => ['Kata sandi saat ini tidak sesuai.']],
                errorCode: 'VALIDATION_ERROR'
            );
        }

        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        return $this->successResponse(null, 'Kata sandi berhasil diperbarui.');
    }
}

