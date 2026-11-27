<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\TaskComment;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CommentController extends Controller
{
    public function store(Request $request, Task $task)
    {
        $userId = (int) ($request->header('X-User-Id') ?: $request->input('user_id', 1));
        $userId = $userId > 0 ? $userId : 1;

        $canObserve = (int) $task->user_id === $userId
            || in_array($userId, array_map('intval', $task->shared_with ?? []), true);
        abort_if(!$canObserve, 403, 'Accès refusé');

        $validated = $request->validate([
            'body' => 'required|string|max:1000',
        ]);

        $authorName = User::find($userId)?->name ?? "Utilisateur #$userId";

        $comment = TaskComment::create([
            'task_id'     => $task->id,
            'user_id'     => $userId,
            'author_name' => $authorName,
            'body'        => trim($validated['body']),
        ]);

        // Notifie le créateur de la tâche si un observateur vient de commenter
        if ((int) $task->user_id !== $userId) {
            UserNotification::create([
                'user_id'    => (int) $task->user_id,
                'task_id'    => $task->id,
                'actor_name' => $authorName,
                'message'    => "{$authorName} a commenté « {$task->title} » : " . Str::limit(trim($validated['body']), 60),
                'is_read'    => false,
            ]);
        }

        return response()->json($comment, 201);
    }
}
