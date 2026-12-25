package com.tasktracker.app.ui.auth

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Mail
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tasktracker.app.domain.model.BootstrapState
import com.tasktracker.app.ui.theme.ObsidianColors

@Composable
fun AuthScreen(
    bootstrapState: BootstrapState,
    uiState: AuthUiState,
    onSignIn: (String, String) -> Unit,
    onCreateAccount: (String, String, String) -> Unit,
    onClaimFirstAdmin: (String, String, String) -> Unit,
    onGoogleSignInClick: () -> Unit,
    onForgotPassword: (String) -> Unit
) {
    var isSignInMode by rememberSaveable { mutableStateOf(true) }
    var fullName by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }
    var passwordVisible by rememberSaveable { mutableStateOf(false) }
    var showFirstAdminDialog by rememberSaveable { mutableStateOf(false) }

    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val buttonScale by animateFloatAsState(if (isPressed) 0.98f else 1f, label = "ctaScale")

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianColors.PureBlack)
            .systemBarsPadding()
            .imePadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Glowing Eclipse Figure Header
        EclipseGlowArt(
            modifier = Modifier
                .fillMaxWidth()
                .height(172.dp)
        )

        Spacer(modifier = Modifier.height(8.dp))

        // Brand Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TaskTrackerRingIcon(modifier = Modifier.size(28.dp))
            Spacer(modifier = Modifier.width(10.dp))
            Text(
                text = "Task Tracker",
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                color = ObsidianColors.TextPrimary
            )
        }

        Spacer(modifier = Modifier.height(16.dp))

        Column(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = if (isSignInMode) "Welcome back" else "Create account",
                fontSize = 28.sp,
                fontWeight = FontWeight.SemiBold,
                color = ObsidianColors.TextPrimary
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = if (isSignInMode) {
                    "Sign in to continue tracking tasks, budgets, and team milestones."
                } else {
                    "Activate your account using an email authorized by your Admin."
                },
                fontSize = 14.sp,
                color = ObsidianColors.TextSecondary
            )
        }

        Spacer(modifier = Modifier.height(20.dp))

        // Sign in / Create account segmented toggle
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(ObsidianColors.SurfaceCard)
                .border(1.dp, ObsidianColors.BorderSubtle, RoundedCornerShape(14.dp))
                .padding(4.dp)
        ) {
            AuthModeTab(
                label = "Sign in",
                selected = isSignInMode,
                modifier = Modifier.weight(1f),
                onClick = { isSignInMode = true }
            )
            AuthModeTab(
                label = "Create account",
                selected = !isSignInMode,
                modifier = Modifier.weight(1f),
                onClick = { isSignInMode = false }
            )
        }

        Spacer(modifier = Modifier.height(20.dp))

        AnimatedVisibility(visible = !isSignInMode) {
            Column {
                Text(
                    text = "Full name",
                    fontSize = 12.sp,
                    color = ObsidianColors.TextSecondary
                )
                Spacer(modifier = Modifier.height(6.dp))
                ObsidianInputField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    placeholder = "Jordan Lee",
                    leadingIcon = Icons.Outlined.Person
                )
                Spacer(modifier = Modifier.height(14.dp))
            }
        }

        Column(modifier = Modifier.fillMaxWidth()) {
            Text(
                text = "Email address",
                fontSize = 12.sp,
                color = ObsidianColors.TextSecondary
            )
            Spacer(modifier = Modifier.height(6.dp))
            ObsidianInputField(
                value = email,
                onValueChange = { email = it },
                placeholder = "name@domain.com",
                leadingIcon = Icons.Outlined.Mail,
                keyboardType = KeyboardType.Email
            )
        }

        Spacer(modifier = Modifier.height(14.dp))

        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Password",
                    fontSize = 12.sp,
                    color = ObsidianColors.TextSecondary
                )
                if (isSignInMode) {
                    Text(
                        text = "Forgot password?",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = ObsidianColors.TextPrimary,
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .clickable(enabled = email.isNotBlank()) { onForgotPassword(email) }
                            .padding(horizontal = 4.dp, vertical = 2.dp)
                    )
                }
            }
            Spacer(modifier = Modifier.height(6.dp))
            ObsidianInputField(
                value = password,
                onValueChange = { password = it },
                placeholder = "Enter your password",
                leadingIcon = Icons.Outlined.Lock,
                isPassword = true,
                passwordVisible = passwordVisible,
                onTogglePasswordVisibility = { passwordVisible = !passwordVisible }
            )
        }

        if (uiState.errorMessage != null) {
            Spacer(modifier = Modifier.height(12.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(ObsidianColors.ErrorSurface)
                    .padding(12.dp)
            ) {
                Text(
                    text = uiState.errorMessage,
                    fontSize = 12.sp,
                    color = ObsidianColors.ErrorText
                )
            }
        }

        if (uiState.infoMessage != null) {
            Spacer(modifier = Modifier.height(12.dp))
            Text(
                text = uiState.infoMessage,
                fontSize = 12.sp,
                color = ObsidianColors.TextPrimary,
                modifier = Modifier.fillMaxWidth()
            )
        }

        Spacer(modifier = Modifier.height(20.dp))

        // White Primary Pill CTA
        Button(
            onClick = {
                if (isSignInMode) {
                    onSignIn(email, password)
                } else {
                    onCreateAccount(email, fullName, password)
                }
            },
            enabled = !uiState.isLoading,
            interactionSource = interactionSource,
            shape = CircleShape,
            colors = ButtonDefaults.buttonColors(
                containerColor = ObsidianColors.PrimaryWhite,
                contentColor = ObsidianColors.PureBlack
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .scale(buttonScale)
        ) {
            Text(
                text = if (uiState.isLoading) "Please wait..." else if (isSignInMode) "Sign in" else "Create account",
                fontWeight = FontWeight.SemiBold,
                fontSize = 15.sp
            )
            Spacer(modifier = Modifier.width(8.dp))
            Icon(
                imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                contentDescription = null,
                modifier = Modifier.size(18.dp)
            )
        }

        Spacer(modifier = Modifier.height(18.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            HorizontalDivider(modifier = Modifier.weight(1f), color = ObsidianColors.BorderSubtle)
            Text(
                text = "OR",
                fontSize = 11.sp,
                color = ObsidianColors.TextMuted,
                modifier = Modifier.padding(horizontal = 12.dp)
            )
            HorizontalDivider(modifier = Modifier.weight(1f), color = ObsidianColors.BorderSubtle)
        }

        Spacer(modifier = Modifier.height(18.dp))

        OutlinedButton(
            onClick = onGoogleSignInClick,
            shape = CircleShape,
            border = BorderStroke(1.dp, ObsidianColors.BorderSubtle),
            colors = ButtonDefaults.outlinedButtonColors(
                containerColor = ObsidianColors.SurfaceCard,
                contentColor = ObsidianColors.TextPrimary
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
        ) {
            Text(
                text = "Continue with Google",
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium
            )
        }

        if (!bootstrapState.adminClaimed) {
            Spacer(modifier = Modifier.height(20.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(ObsidianColors.SurfaceCard)
                    .border(1.dp, ObsidianColors.BorderSubtle, RoundedCornerShape(16.dp))
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Outlined.Shield,
                    contentDescription = null,
                    tint = ObsidianColors.TextPrimary,
                    modifier = Modifier.size(20.dp)
                )
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "First Admin Setup",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = ObsidianColors.TextPrimary
                    )
                    Text(
                        text = "Initialize the first organization Admin safely.",
                        fontSize = 12.sp,
                        color = ObsidianColors.TextSecondary
                    )
                }
                TextButton(onClick = { showFirstAdminDialog = true }) {
                    Text("Set up", color = ObsidianColors.PrimaryWhite, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }

    if (showFirstAdminDialog) {
        FirstAdminDialog(
            onDismiss = { showFirstAdminDialog = false },
            onConfirm = { adminEmail, adminName, adminPass ->
                showFirstAdminDialog = false
                onClaimFirstAdmin(adminEmail, adminName, adminPass)
            }
        )
    }
}

@Composable
private fun AuthModeTab(
    label: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .height(40.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(if (selected) ObsidianColors.SurfaceElevated else Color.Transparent)
            .then(
                if (selected) Modifier.border(1.dp, ObsidianColors.BorderActive, RoundedCornerShape(10.dp))
                else Modifier
            )
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            color = if (selected) ObsidianColors.TextPrimary else ObsidianColors.TextSecondary
        )
    }
}

@Composable
private fun ObsidianInputField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    leadingIcon: androidx.compose.ui.graphics.vector.ImageVector,
    keyboardType: KeyboardType = KeyboardType.Text,
    isPassword: Boolean = false,
    passwordVisible: Boolean = false,
    onTogglePasswordVisibility: (() -> Unit)? = null
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        singleLine = true,
        placeholder = { Text(placeholder, color = ObsidianColors.TextMuted, fontSize = 14.sp) },
        leadingIcon = {
            Icon(
                imageVector = leadingIcon,
                contentDescription = null,
                tint = ObsidianColors.TextSecondary
            )
        },
        trailingIcon = if (isPassword && onTogglePasswordVisibility != null) {
            {
                IconButton(onClick = onTogglePasswordVisibility) {
                    Icon(
                        imageVector = if (passwordVisible) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                        contentDescription = if (passwordVisible) "Hide password" else "Show password",
                        tint = ObsidianColors.TextSecondary
                    )
                }
            }
        } else null,
        visualTransformation = if (isPassword && !passwordVisible) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = keyboardType),
        shape = RoundedCornerShape(14.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = ObsidianColors.InputFill,
            unfocusedContainerColor = ObsidianColors.InputFill,
            focusedBorderColor = ObsidianColors.PrimaryWhite.copy(alpha = 0.55f),
            unfocusedBorderColor = ObsidianColors.BorderSubtle,
            focusedTextColor = ObsidianColors.TextPrimary,
            unfocusedTextColor = ObsidianColors.TextPrimary,
            cursorColor = ObsidianColors.PrimaryWhite
        ),
        modifier = Modifier.fillMaxWidth()
    )
}

@Composable
private fun EclipseGlowArt(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        val center = Offset(size.width / 2f, size.height * 0.52f)
        val radius = size.minDimension * 0.36f
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color.White.copy(alpha = 0.24f), Color.Transparent),
                center = center,
                radius = radius * 1.9f
            ),
            radius = radius * 1.9f,
            center = center
        )
        drawCircle(color = Color.Black, radius = radius, center = center)
        drawCircle(
            color = Color.White.copy(alpha = 0.9f),
            radius = radius,
            center = center,
            style = Stroke(width = 3.dp.toPx())
        )
    }
}

@Composable
private fun TaskTrackerRingIcon(modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        drawCircle(color = ObsidianColors.SurfaceElevated)
        drawCircle(
            color = ObsidianColors.PrimaryWhite,
            radius = size.minDimension * 0.28f,
            style = Stroke(width = 2.dp.toPx())
        )
        drawLine(
            color = ObsidianColors.PrimaryWhite,
            start = Offset(size.width * 0.32f, size.height * 0.68f),
            end = Offset(size.width * 0.68f, size.height * 0.32f),
            strokeWidth = 2.dp.toPx()
        )
    }
}

@Composable
private fun FirstAdminDialog(
    onDismiss: () -> Unit,
    onConfirm: (String, String, String) -> Unit
) {
    var name by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = ObsidianColors.SurfaceCard,
        title = { Text("First Admin Setup", color = ObsidianColors.TextPrimary) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    "One-time setup. Locks permanently after the first Admin registers.",
                    fontSize = 12.sp,
                    color = ObsidianColors.TextSecondary
                )
                ObsidianInputField(
                    value = name,
                    onValueChange = { name = it },
                    placeholder = "Full name",
                    leadingIcon = Icons.Outlined.Person
                )
                ObsidianInputField(
                    value = email,
                    onValueChange = { email = it },
                    placeholder = "admin@company.com",
                    leadingIcon = Icons.Outlined.Mail,
                    keyboardType = KeyboardType.Email
                )
                ObsidianInputField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = "Password (8+ chars)",
                    leadingIcon = Icons.Outlined.Lock,
                    isPassword = true
                )
            }
        },
        confirmButton = {
            Button(
                onClick = { onConfirm(email, name, password) },
                colors = ButtonDefaults.buttonColors(
                    containerColor = ObsidianColors.PrimaryWhite,
                    contentColor = ObsidianColors.PureBlack
                )
            ) {
                Text("Claim Admin")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = ObsidianColors.TextSecondary)
            }
        }
    )
}
