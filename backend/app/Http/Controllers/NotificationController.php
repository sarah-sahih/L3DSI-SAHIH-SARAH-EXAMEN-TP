<?php

namespace App\Http\Controllers;

use App\Models\UserNotification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    private function currentUserId(Request $request): int
    {
        $id = (int) ($request->header('X-User-Id') ?: $request->input('user_id', 1));
        return $id > 0 ? $id : 1;
    }

    public function index(Request $request)
    {
        return UserNotification::where('user_id', $this->currentUserId($request))
            ->orderByDesc('id')
            ->limit(30)
            ->get();
    }

    public function markAllRead(Request $request)
    {
        UserNotification::where('user_id', $this->currentUserId($request))
            ->where('is_read', false)
            ->update(['is_read' => true]);

        return response()->json(['ok' => true]);
    }
}
