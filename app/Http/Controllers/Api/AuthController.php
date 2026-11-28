<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CrmSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials do not match our records.'],
            ]);
        }

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'authority' => ['admin', 'user'],
                'avatar' => '/img/avatars/thumb-1.jpg',
            ],
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:6',
        ]);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
        ]);

        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'authority' => ['admin', 'user'],
                'avatar' => '/img/avatars/thumb-1.jpg',
            ],
        ], 201);
    }

    public function user(Request $request): JsonResponse
    {
        $user = $request->user();
        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'authority' => ['admin', 'user'],
            'avatar' => '/img/avatars/thumb-1.jpg',
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        if ($request->user() && $request->user()->currentAccessToken()) {
            $request->user()->currentAccessToken()->delete();
        }
        return response()->json(['message' => 'Logged out successfully']);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email|exists:users,email',
        ]);

        return response()->json([
            'message' => 'Password reset instructions have been generated for your account.',
            'email' => $request->email,
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email|exists:users,email',
            'password' => 'required|string|min:6|confirmed',
        ]);

        $user = User::where('email', $request->email)->firstOrFail();
        $user->password = Hash::make($request->password);
        $user->save();

        return response()->json([
            'message' => 'Password has been reset successfully. You can now sign in with your new password.',
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => 'required',
            'new_password' => 'required|string|min:6|confirmed',
        ]);

        $user = $request->user() ?: User::first();

        if (!Hash::check($request->current_password, $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['The current password provided is incorrect.'],
            ]);
        }

        $user->password = Hash::make($request->new_password);
        $user->save();

        return response()->json([
            'message' => 'Your password has been updated successfully.',
        ]);
    }

    public function getProfile(Request $request): JsonResponse
    {
        $user = $request->user() ?: User::first();
        if (!$user) {
            return response()->json(['message' => 'User not found'], 404);
        }

        return response()->json([
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'authority' => ['admin', 'user'],
            ],
            'profile' => [
                'studio_name' => CrmSetting::get('profile_studio_name', 'Freelancer Studio'),
                'job_title' => CrmSetting::get('profile_job_title', 'Full-Stack Cloud & Software Architecture'),
                'business_email' => CrmSetting::get('profile_business_email', $user->email),
                'phone' => CrmSetting::get('profile_phone', ''),
                'address' => CrmSetting::get('profile_address', ''),
                'location' => CrmSetting::get('profile_location', ''),
                'tax_id' => CrmSetting::get('profile_tax_id', ''),
                'invoice_footer' => CrmSetting::get('profile_invoice_footer', ''),
            ],
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user() ?: User::first();
        if (!$user) {
            return response()->json(['message' => 'User not found'], 404);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email,' . $user->id,
            'studio_name' => 'nullable|string|max:255',
            'job_title' => 'nullable|string|max:255',
            'business_email' => 'nullable|email|max:255',
            'phone' => 'nullable|string|max:60',
            'address' => 'nullable|string|max:500',
            'location' => 'nullable|string|max:255',
            'tax_id' => 'nullable|string|max:120',
            'invoice_footer' => 'nullable|string|max:1000',
        ]);

        $user->name = $validated['name'];
        $user->email = $validated['email'];
        $user->save();

        CrmSetting::set('profile_studio_name', $validated['studio_name'] ?? 'Freelancer Studio', 'profile');
        CrmSetting::set('profile_job_title', $validated['job_title'] ?? 'Full-Stack Cloud & Software Architecture', 'profile');
        CrmSetting::set('profile_business_email', $validated['business_email'] ?? $user->email, 'profile');
        CrmSetting::set('profile_phone', $validated['phone'] ?? '', 'profile');
        CrmSetting::set('profile_address', $validated['address'] ?? '', 'profile');
        CrmSetting::set('profile_location', $validated['location'] ?? '', 'profile');
        CrmSetting::set('profile_tax_id', $validated['tax_id'] ?? '', 'profile');
        CrmSetting::set('profile_invoice_footer', $validated['invoice_footer'] ?? '', 'profile');

        return response()->json([
            'message' => 'Profile & business details updated successfully',
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'authority' => ['admin', 'user'],
            ],
            'profile' => [
                'studio_name' => CrmSetting::get('profile_studio_name', 'Freelancer Studio'),
                'job_title' => CrmSetting::get('profile_job_title', 'Full-Stack Cloud & Software Architecture'),
                'business_email' => CrmSetting::get('profile_business_email', $user->email),
                'phone' => CrmSetting::get('profile_phone', ''),
                'address' => CrmSetting::get('profile_address', ''),
                'location' => CrmSetting::get('profile_location', ''),
                'tax_id' => CrmSetting::get('profile_tax_id', ''),
                'invoice_footer' => CrmSetting::get('profile_invoice_footer', ''),
            ],
        ]);
    }
}
