package com.tasktracker.app.ui.roles

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Star
import androidx.compose.material.icons.outlined.StarBorder
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tasktracker.app.domain.model.StaffAllowlistEntry
import com.tasktracker.app.domain.model.UserProfile
import com.tasktracker.app.domain.model.UserRole
import com.tasktracker.app.ui.theme.ObsidianColors

@Composable
fun RoleHomeScreen(
    user: UserProfile,
    roster: List<StaffAllowlistEntry>,
    onAuthorizeStaff: (String, UserRole, String, Boolean) -> Unit,
    onToggleImportance: (StaffAllowlistEntry) -> Unit,
    onRemoveStaff: (StaffAllowlistEntry) -> Unit,
    onSignOut: () -> Unit
) {
    var inviteEmail by rememberSaveable { mutableStateOf("") }
    var inviteDept by rememberSaveable { mutableStateOf("Operations") }
    var inviteRole by rememberSaveable { mutableStateOf(UserRole.EMPLOYEE) }
    var inviteImportant by rememberSaveable { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianColors.PureBlack)
            .systemBarsPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "${user.role.label} · ${user.department}",
                        fontSize = 12.sp,
                        color = ObsidianColors.TextSecondary
                    )
                    Text(
                        text = user.fullName,
                        fontSize = 24.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = ObsidianColors.TextPrimary
                    )
                }
                OutlinedButton(
                    onClick = onSignOut,
                    shape = CircleShape
                ) {
                    Text("Sign out", color = ObsidianColors.TextPrimary, fontSize = 12.sp)
                }
            }
        }

        if (user.role == UserRole.ADMIN) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(ObsidianColors.SurfaceCard)
                        .border(1.dp, ObsidianColors.BorderSubtle, RoundedCornerShape(18.dp))
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "Authorize Staff Email",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = ObsidianColors.TextPrimary
                    )
                    OutlinedTextField(
                        value = inviteEmail,
                        onValueChange = { inviteEmail = it },
                        placeholder = { Text("staff@company.com") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = inviteDept,
                        onValueChange = { inviteDept = it },
                        placeholder = { Text("Department") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        UserRole.entries.forEach { role ->
                            FilterChip(
                                selected = inviteRole == role,
                                onClick = { inviteRole = role },
                                label = { Text(role.label) }
                            )
                        }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(
                            checked = inviteImportant,
                            onCheckedChange = { inviteImportant = it }
                        )
                        Text(
                            text = "Mark as Important Person",
                            fontSize = 13.sp,
                            color = ObsidianColors.TextPrimary
                        )
                    }
                    Button(
                        onClick = {
                            if (inviteEmail.isNotBlank()) {
                                onAuthorizeStaff(inviteEmail, inviteRole, inviteDept, inviteImportant)
                                inviteEmail = ""
                                inviteImportant = false
                            }
                        },
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = ObsidianColors.PrimaryWhite,
                            contentColor = ObsidianColors.PureBlack
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Text("Authorize Email", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        item {
            Text(
                text = "Authorized Staff (${roster.size})",
                fontSize = 16.sp,
                fontWeight = FontWeight.SemiBold,
                color = ObsidianColors.TextPrimary
            )
        }

        items(roster, key = { it.emailNormalized }) { entry ->
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(ObsidianColors.SurfaceCard)
                    .border(1.dp, ObsidianColors.BorderSubtle, RoundedCornerShape(14.dp))
                    .padding(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = entry.emailDisplay,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Medium,
                            color = ObsidianColors.TextPrimary
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "${entry.role.label} · ${entry.department} · ${entry.status}",
                            fontSize = 12.sp,
                            color = ObsidianColors.TextSecondary
                        )
                    }
                    if (user.role == UserRole.ADMIN) {
                        Row {
                            IconButton(onClick = { onToggleImportance(entry) }) {
                                Icon(
                                    imageVector = if (entry.isImportant) Icons.Outlined.Star else Icons.Outlined.StarBorder,
                                    contentDescription = "Toggle important",
                                    tint = ObsidianColors.TextPrimary
                                )
                            }
                            if (entry.emailNormalized != user.emailNormalized) {
                                IconButton(onClick = { onRemoveStaff(entry) }) {
                                    Icon(
                                        imageVector = Icons.Outlined.Delete,
                                        contentDescription = "Remove staff",
                                        tint = ObsidianColors.TextSecondary
                                    )
                                }
                            }
                        }
                    }
                }
                HorizontalDivider(color = ObsidianColors.BorderSubtle.copy(alpha = 0.5f))
            }
        }
    }
}
