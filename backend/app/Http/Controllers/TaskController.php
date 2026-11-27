<?php
namespace App\Http\Controllers;

use App\Models\Task;
use Illuminate\Http\Request;

class TaskController extends Controller
{
    private function rules(): array
    {
        return [
            'title'            => 'required|string|max:255',
            'description'      => 'nullable|string',
            'priority'         => 'required|in:faible,moyenne,elevee',
            'status'           => 'sometimes|in:a_faire,terminee',
            'photo_uri'        => 'nullable|string',
            'attachments'      => 'nullable|array',
            'attachments.*.name' => 'nullable|string|max:255',
            'attachments.*.uri' => 'required_with:attachments|string',
            'attachments.*.mimeType' => 'nullable|string|max:255',
            'attachments.*.size' => 'nullable|integer',
            'reminder_at'      => 'nullable|date',
            'location_lat'     => 'nullable|numeric|between:-90,90',
            'location_lng'     => 'nullable|numeric|between:-180,180',
            'location_address' => 'nullable|string|max:255',
            'shared_with'      => 'nullable|array',
            'shared_with.*'    => 'integer|exists:users,id',
        ];
    }

    private function currentUserId(Request $request): int
    {
        $id = (int) ($request->header('X-User-Id') ?: $request->input('user_id', 1));
        return $id > 0 ? $id : 1;
    }

    private function canObserve(Task $task, int $userId): bool
    {
        return (int) $task->user_id === $userId
            || in_array($userId, array_map('intval', $task->shared_with ?? []), true);
    }

    public function index(Request $request)
    {
        $userId = $this->currentUserId($request);
        return Task::with('comments')
            ->where('user_id', $userId)
            ->orWhereJsonContains('shared_with', $userId)
            ->orderByDesc('id')
            ->get();
    }

    public function store(Request $request)
    {
        $userId = $this->currentUserId($request);
        $data = $request->validate($this->rules());
        $data['user_id'] = $userId;
        $data['shared_with'] = array_values(array_filter(
            array_map('intval', $data['shared_with'] ?? []),
            fn (int $id) => $id !== $userId,
        ));
        $task = Task::create($data);
        return response()->json($task->fresh('comments'), 201);
    }

    public function show(Request $request, Task $task)
    {
        abort_if(!$this->canObserve($task, $this->currentUserId($request)), 403, 'Accès refusé');
        return $task->load('comments');
    }

    public function update(Request $request, Task $task)
    {
        $userId = $this->currentUserId($request);
        abort_if((int) $task->user_id !== $userId, 403, 'Seul le créateur peut modifier cette tâche');
        $data = $request->validate($this->rules());
        if (array_key_exists('shared_with', $data)) {
            $data['shared_with'] = array_values(array_filter(
                array_map('intval', $data['shared_with'] ?? []),
                fn (int $id) => $id !== $userId,
            ));
        }
        $task->update($data);
        return $task->fresh('comments');
    }

    public function destroy(Request $request, Task $task)
    {
        abort_if((int) $task->user_id !== $this->currentUserId($request), 403, 'Seul le créateur peut supprimer cette tâche');
        $task->delete();
        return response()->noContent();
    }
}
