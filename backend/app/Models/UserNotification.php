<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserNotification extends Model
{
    protected $fillable = ['user_id', 'task_id', 'actor_name', 'message', 'is_read'];

    protected $casts = [
        'user_id' => 'integer',
        'task_id' => 'integer',
        'is_read' => 'boolean',
    ];
}
