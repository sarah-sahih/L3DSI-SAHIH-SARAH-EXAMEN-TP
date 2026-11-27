<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Task extends Model
{
    protected $fillable = [
        'user_id', 'shared_with', 'title', 'description', 'priority', 'status', 'photo_uri',
        'attachments', 'reminder_at', 'location_lat', 'location_lng', 'location_address',
    ];

    protected $casts = [
        'user_id' => 'integer',
        'shared_with' => 'array',
        'attachments' => 'array',
        'reminder_at' => 'datetime',
        'location_lat' => 'float',
        'location_lng' => 'float',
    ];

    public function comments()
    {
        return $this->hasMany(TaskComment::class)->orderByDesc('id');
    }
}
