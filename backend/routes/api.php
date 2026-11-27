<?php
use App\Http\Controllers\CommentController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UploadController;
use App\Models\User;
use Illuminate\Support\Facades\Route;

Route::get('users', fn () => User::select('id', 'name', 'email')->orderBy('id')->get());
Route::apiResource('tasks', TaskController::class);
Route::post('tasks/{task}/comments', [CommentController::class, 'store']);
Route::get('notifications', [NotificationController::class, 'index']);
Route::post('notifications/read-all', [NotificationController::class, 'markAllRead']);
Route::post('upload', [UploadController::class, 'store']);
