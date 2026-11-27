<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TaskComment extends Model
{
    protected $fillable = ['task_id', 'user_id', 'author_name', 'body'];

    protected $casts = [
        'task_id' => 'integer',
        'user_id' => 'integer',
    ];
}
